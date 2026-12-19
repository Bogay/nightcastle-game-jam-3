using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using InstantReplay.Suite;
using InstantReplay.Suite.Sharing.Discord;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.SceneManagement;

namespace AutoClip
{
    /// <summary>
    ///     Records a clip while an <see cref="AutoPlayer" /> plays the game, then posts it to Discord.
    ///     Start it in Play mode with <see cref="Run" /> and poll <see cref="StatusLine" /> until it is Done or Failed.
    /// </summary>
    /// <remarks>
    ///     The webhook URL is read from the AUTOCLIP_DISCORD_WEBHOOK environment variable, or else from
    ///     UserSettings/discord-webhook.txt (ignored by git). Without one, the clip is only saved locally.
    ///     The player is, in order: an <see cref="AutoPlayer" /> placed in the scene, one registered for the scene with
    ///     <see cref="AutoPlayerForSceneAttribute" />, or <see cref="RandomInputAutoPlayer" />.
    ///     With <c>fixedStep</c>, the clip is recorded by <see cref="FixedStepCapture" /> in game time instead, for
    ///     machines too slow to render the game in real time; such clips have no sound.
    /// </remarks>
    public sealed class AutoClipRunner : MonoBehaviour
    {
        public enum RunState
        {
            Idle,
            Recording,
            Uploading,
            Done,
            Failed
        }

        private const string WebhookEnvVar = "AUTOCLIP_DISCORD_WEBHOOK";
        // "0" saves clips without posting them, whatever webhook is configured, for a caller that posts them itself.
        private const string PostEnvVar = "AUTOCLIP_POST";
        private const string WebhookFileName = "discord-webhook.txt";

        // Discord's upload limit for servers without boosts.
        private const int MaxUploadMegabytes = 10;

        // About 2.1 Mbps in total, so 30 seconds stay well under 10 MiB.
        private const int VideoBitsPerSecond = 2_000_000;
        private const int AudioBitsPerSecond = 96_000;
        private const int FrameRate = 30;

        public static RunState State { get; private set; } = RunState.Idle;
        public static string Message { get; private set; } = "";
        public static string StatusLine => $"{State}: {Message}";

        /// <summary>The file of the last clip saved, or null before one is saved.</summary>
        public static string ClipPath { get; private set; }

        /// <summary>What happened in the game during the last clip, or null before one is recorded.</summary>
        public static ClipReport Report { get; private set; }

        /// <summary>The variant of the scene being recorded (see <see cref="AutoPlayerForSceneAttribute.Variant" />), or null.</summary>
        public static string Variant { get; private set; }

        private List<ClipProbe> probes;

        /// <summary>
        ///     Starts recording. The clip is cut after <paramref name="maxSeconds" /> of game time at the latest. With
        ///     <paramref name="fixedStep" />, game time advances one video frame per rendered frame, however long that
        ///     takes (see <see cref="FixedStepCapture" />). A <paramref name="variant" /> is played by the AutoPlayer
        ///     registered for it, and fails without one.
        /// </summary>
        public static void Run(string comment = null, float maxSeconds = 30f, bool fixedStep = false, string variant = null)
        {
            if (!Application.isPlaying) throw new InvalidOperationException("AutoClip runs only in Play mode.");
            if (State is RunState.Recording or RunState.Uploading)
                throw new InvalidOperationException("A clip is already being made.");

            ClipPath = null;
            Report = null;
            Variant = string.IsNullOrEmpty(variant) ? null : variant;
            var host = new GameObject(nameof(AutoClipRunner));
            DontDestroyOnLoad(host);
            var runner = host.AddComponent<AutoClipRunner>();
            if (fixedStep) runner.RunFixedStepAsync(comment, maxSeconds);
            else runner.RunAsync(comment, maxSeconds);
        }

        private async void RunAsync(string comment, float maxSeconds)
        {
            InstantReplayRecorder recorder = null;
            AutoPlayer player = null;
            try
            {
                SetStatus(RunState.Recording, "starting");
                // InstantReplay records the active AudioListener and fails without one, and its muxer needs an audio
                // stream: give a scene without a listener a temporary one, which records whatever the scene plays.
                if (FindAnyObjectByType<AudioListener>() == null) gameObject.AddComponent<AudioListener>();
                recorder = new InstantReplayRecorder(CreateSettings());
                player = ResolvePlayer();

                var metadata = new Dictionary<string, string> { ["scene"] = SceneManager.GetActiveScene().name };
                var commit = ReadGitCommit();
                if (commit != null) metadata["commit"] = commit;
                var recording = recorder.StartUnbounded(new UnboundedRecordingRequest { Metadata = metadata });
                SetStatus(RunState.Recording, $"{player.GetType().Name}, up to {maxSeconds:0} s");

                var finished = false;
                var routine = player.StartCoroutine(RunToEnd(player.Play(), () => finished = true));
                BeginReport();
                var startedAt = Time.realtimeSinceStartup;
                while (!finished && Time.realtimeSinceStartup - startedAt < maxSeconds)
                {
                    await Awaitable.NextFrameAsync();
                    FrameReport();
                }

                if (!finished) player.StopCoroutine(routine);
                EndReport(player, Time.realtimeSinceStartup - startedAt);

                var entry = await recording.StopAsync();
                var sizeMiB = entry.SizeBytes / (1024.0 * 1024.0);
                var saved = $"{entry.FilePath} ({entry.DurationSeconds:0.0} s, {sizeMiB:0.0} MiB)";
                ClipPath = entry.FilePath;

                if (!ShouldPost(saved, out var webhookUrl)) return;

                var target = ScriptableObject.CreateInstance<DiscordShareTarget>();
                target.WebhookUrl = webhookUrl;
                target.MaxUploadMegabytes = MaxUploadMegabytes;
                var request = new ShareRequest(new[] { entry }) { Comment = comment };
                if (!target.CanShare(request, out var reason))
                {
                    SetStatus(RunState.Failed, $"saved {saved}; not posted: {reason}");
                    return;
                }

                SetStatus(RunState.Uploading, saved);
                var result = await target.ShareAsync(request, new ShareContext(), CancellationToken.None);
                SetStatus(RunState.Done, $"{result.Message}: {saved}");
            }
            catch (Exception ex)
            {
                Debug.LogException(ex);
                SetStatus(RunState.Failed, ex.Message);
            }
            finally
            {
                if (player != null) player.Cleanup();
                recorder?.Dispose();
                Destroy(gameObject);
            }
        }

        private async void RunFixedStepAsync(string comment, float maxSeconds)
        {
            FixedStepCapture capture = null;
            GameTimeAudio audio = null;
            AutoPlayer player = null;
            try
            {
                SetStatus(RunState.Recording, "starting (fixed step)");
                player = ResolvePlayer();
                var scene = SceneManager.GetActiveScene().name;
                var commit = ReadGitCommit();
                var directory = Path.Combine(Application.persistentDataPath, "InstantReplay", "Recordings");
                capture = new FixedStepCapture(
                    Path.Combine(directory, $"AutoClip_{DateTime.Now:yyyyMMdd_HHmmss}.mp4"), FrameRate,
                    VideoBitsPerSecond);

                Time.captureFramerate = FrameRate;
                ClipTime.Begin();
                audio = GameTimeAudio.Attach(gameObject);
                var finished = false;
                var routine = player.StartCoroutine(RunToEnd(player.Play(), () => finished = true));
                BeginReport();
                var frames = Mathf.CeilToInt(maxSeconds * FrameRate);
                var startedAt = Time.realtimeSinceStartup;
                SetStatus(RunState.Recording, $"{player.GetType().Name}, up to {maxSeconds:0} s of game time");
                while (!finished && capture.FrameCount < frames)
                {
                    await Awaitable.EndOfFrameAsync();
                    capture.CaptureFrame();
                    await Awaitable.NextFrameAsync();
                    FrameReport();
                }

                if (!finished) player.StopCoroutine(routine);
                EndReport(player, (float)capture.DurationSeconds);
                Time.captureFramerate = 0;
                ClipTime.End();
                var wallSeconds = Time.realtimeSinceStartup - startedAt;
                await capture.FinishAsync();

                var sizeBytes = new FileInfo(capture.OutputPath).Length;
                var saved = $"{capture.OutputPath} ({capture.DurationSeconds:0.0} s, {sizeBytes / (1024.0 * 1024.0):0.0} MiB, " +
                            $"recorded in {wallSeconds:0} s at {capture.FrameCount / Mathf.Max(wallSeconds, 0.001f):0.0} fps)";
                ClipPath = capture.OutputPath;

                if (!ShouldPost(saved, out var webhookUrl)) return;

                if (sizeBytes > MaxUploadMegabytes * 1024L * 1024L)
                {
                    SetStatus(RunState.Failed, $"saved {saved}; not posted: larger than {MaxUploadMegabytes} MiB");
                    return;
                }

                SetStatus(RunState.Uploading, saved);
                var message = new StringBuilder();
                if (!string.IsNullOrEmpty(comment)) message.AppendLine(comment);
                message.Append("scene: ").AppendLine(scene);
                if (commit != null) message.Append("commit: ").AppendLine(commit);
                await PostToDiscordAsync(webhookUrl, message.ToString().TrimEnd(), capture.OutputPath);
                SetStatus(RunState.Done, $"Posted 1 file(s) to Discord: {saved}");
            }
            catch (Exception ex)
            {
                Debug.LogException(ex);
                SetStatus(RunState.Failed, ex.Message);
            }
            finally
            {
                Time.captureFramerate = 0;
                ClipTime.End();
                if (audio != null) audio.Dispose();
                if (player != null) player.Cleanup();
                capture?.Dispose();
                Destroy(gameObject);
            }
        }

        private static async Task PostToDiscordAsync(string webhookUrl, string content, string filePath)
        {
            const int maxContentLength = 2000;
            if (content.Length > maxContentLength) content = content.Substring(0, maxContentLength - 1) + "…";
            var payload = JsonUtility.ToJson(new DiscordPayload { content = content });
            var bytes = await Task.Run(() => File.ReadAllBytes(filePath));
            var sections = new List<IMultipartFormSection>
            {
                new MultipartFormDataSection("payload_json", Encoding.UTF8.GetBytes(payload), "application/json"),
                new MultipartFormFileSection("files[0]", bytes, Path.GetFileName(filePath), "video/mp4")
            };
            using var request = UnityWebRequest.Post(webhookUrl, sections);
            await request.SendWebRequest();
            if (request.result != UnityWebRequest.Result.Success)
                throw new InvalidOperationException(
                    $"Discord upload failed: {request.responseCode} {request.error} {request.downloadHandler?.text}");
        }

        [Serializable]
        private sealed class DiscordPayload
        {
#pragma warning disable IDE1006
            public string content;
#pragma warning restore IDE1006
        }

        private void BeginReport()
        {
            Report = new ClipReport();
            Application.logMessageReceived += OnLogMessage;
            probes = ClipProbe.CreateAll();
            foreach (var probe in probes.ToArray()) RunProbe(probe, probe.Begin);
        }

        private void FrameReport()
        {
            foreach (var probe in probes.ToArray()) RunProbe(probe, probe.Frame);
        }

        /// <summary>Stops collecting errors and lets the player and the probes fill in the report.</summary>
        private void EndReport(AutoPlayer player, float gameSeconds)
        {
            Application.logMessageReceived -= OnLogMessage;
            Report.GameSeconds = gameSeconds;
            Report.Metric("game_seconds", gameSeconds);
            try
            {
                player.Report(Report);
            }
            catch (Exception ex)
            {
                Report.Error($"{player.GetType().Name}.Report failed: {ex.Message}");
            }

            foreach (var probe in probes.ToArray()) RunProbe(probe, () => probe.End(Report));
            probes.Clear();
            Debug.Log($"[AutoClip] Report: {Report}");
        }

        /// <summary>Runs a probe's step; a probe that throws is reported as an error and dropped.</summary>
        private void RunProbe(ClipProbe probe, Action step)
        {
            try
            {
                step();
            }
            catch (Exception ex)
            {
                Report.Error($"{probe.GetType().Name} failed: {ex.Message}");
                probes.Remove(probe);
            }
        }

        private static void OnLogMessage(string message, string stackTrace, LogType type)
        {
            if (type is LogType.Log or LogType.Warning || message.StartsWith("[AutoClip]", StringComparison.Ordinal))
                return;
            Report?.Error(message);
        }

        private void OnDestroy()
        {
            Application.logMessageReceived -= OnLogMessage;
        }

        private static IEnumerator RunToEnd(IEnumerator play, Action onFinished)
        {
            yield return play;
            onFinished();
        }

        private static InstantReplaySuiteSettings CreateSettings()
        {
            var settings = ScriptableObject.CreateInstance<InstantReplaySuiteSettings>();
            var preset = settings.Presets[0];
            preset.Resolution = ResolutionSpec.ScreenRelative(1f, 1280);
            preset.FrameRate = 30;
            preset.VideoBitrate = BitrateSpec.Fixed(VideoBitsPerSecond);
            preset.AudioBitrate = AudioBitsPerSecond;
            return settings;
        }

        private AutoPlayer ResolvePlayer()
        {
            var inScene = Variant == null ? FindAnyObjectByType<AutoPlayer>() : null;
            if (inScene != null) return inScene;

            var registered = FindRegisteredPlayerType(SceneManager.GetActiveScene(), Variant);
            if (registered != null) return (AutoPlayer)gameObject.AddComponent(registered);
            // A variant shows something its own AutoPlayer does: a random one would not.
            if (Variant != null)
                throw new InvalidOperationException($"no AutoPlayer is registered for the variant \"{Variant}\"");

            return gameObject.AddComponent<RandomInputAutoPlayer>();
        }

        /// <summary>
        ///     The <see cref="AutoPlayer" /> registered for the scene and variant (null for the main clip) by path, else
        ///     by name; null when none is.
        /// </summary>
        private static Type FindRegisteredPlayerType(Scene scene, string variant)
        {
            Type byName = null;
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
            {
                Type[] types;
                try
                {
                    types = assembly.GetTypes();
                }
                catch (ReflectionTypeLoadException ex)
                {
                    types = ex.Types;
                }

                foreach (var type in types)
                {
                    if (type == null || type.IsAbstract || !typeof(AutoPlayer).IsAssignableFrom(type)) continue;
                    foreach (var attribute in type.GetCustomAttributes<AutoPlayerForSceneAttribute>())
                    {
                        var registered = string.IsNullOrEmpty(attribute.Variant) ? null : attribute.Variant;
                        if (!string.Equals(registered, variant, StringComparison.Ordinal)) continue;
                        if (string.Equals(attribute.Scene, scene.path, StringComparison.OrdinalIgnoreCase)) return type;
                        if (byName == null && string.Equals(attribute.Scene, scene.name, StringComparison.Ordinal))
                            byName = type;
                    }
                }
            }

            return byName;
        }

        /// <summary>Finds where to post the clip; when it is not to be posted, reports it saved and returns false.</summary>
        private static bool ShouldPost(string saved, out string webhookUrl)
        {
            webhookUrl = null;
            if (Environment.GetEnvironmentVariable(PostEnvVar)?.Trim() == "0")
            {
                SetStatus(RunState.Done, $"saved {saved}; not posted ({PostEnvVar}=0)");
                return false;
            }

            webhookUrl = ResolveWebhookUrl();
            if (!string.IsNullOrEmpty(webhookUrl)) return true;
            SetStatus(RunState.Done, $"saved {saved}; no webhook configured, not posted");
            return false;
        }

        private static string ResolveWebhookUrl()
        {
            var fromEnv = Environment.GetEnvironmentVariable(WebhookEnvVar);
            if (!string.IsNullOrWhiteSpace(fromEnv)) return fromEnv.Trim();

            var file = Path.Combine(Application.dataPath, "..", "UserSettings", WebhookFileName);
            return File.Exists(file) ? File.ReadAllText(file).Trim() : null;
        }

        /// <summary>
        ///     Short hash of HEAD, with "-dirty" when the working tree has uncommitted changes. Editor only, since builds
        ///     have no repository; returns null when git is unavailable.
        /// </summary>
        private static string ReadGitCommit()
        {
#if UNITY_EDITOR
            try
            {
                var startInfo = new System.Diagnostics.ProcessStartInfo("git", "describe --always --dirty --abbrev=7")
                {
                    WorkingDirectory = Path.Combine(Application.dataPath, ".."),
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using var process = System.Diagnostics.Process.Start(startInfo);
                var output = process.StandardOutput.ReadToEnd().Trim();
                process.WaitForExit(5000);
                return process.ExitCode == 0 && output.Length > 0 ? output : null;
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[AutoClip] Could not read the git commit: {ex.Message}");
                return null;
            }
#else
            return null;
#endif
        }

        private static void SetStatus(RunState state, string message)
        {
            State = state;
            Message = message;
            var line = $"[AutoClip] {StatusLine}";
            if (state == RunState.Failed) Debug.LogError(line);
            else Debug.Log(line);
        }
    }
}
