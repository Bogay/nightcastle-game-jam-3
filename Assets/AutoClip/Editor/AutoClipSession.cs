using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace AutoClip.Editor
{
    /// <summary>
    ///     Records a clip of each scene in turn: opens it, enters Play mode, runs <see cref="AutoClipRunner" />, and
    ///     leaves Play mode. Start it with <see cref="Start" /> and watch the status file until <c>finished</c> is true.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         Progress is written to a JSON file rather than polled through the unity CLI, because each CLI request
    ///         makes the Editor reset input devices, which would disturb the AutoPlayer while it records.
    ///     </para>
    ///     <para>
    ///         Entering Play mode reloads the scripting domain, so the session lives in <see cref="SessionState" />
    ///         and is picked up again by the static constructor after each reload.
    ///     </para>
    /// </remarks>
    [InitializeOnLoad]
    public static class AutoClipSession
    {
        private const string SessionKey = "AutoClip.Session";

        // Seconds allowed for each phase, on top of the clip itself for Recording.
        private const double EnterTimeout = 120;
        private const double SettleSeconds = 1;
        private const double UploadAllowance = 180;
        private const double ExitTimeout = 60;

        // A fixed-step clip takes longer than its length to record: allow up to this many seconds per clip second.
        private const double FixedStepSecondsPerClipSecond = 20;

        static AutoClipSession()
        {
            EditorApplication.update += Tick;
        }

        /// <summary>
        ///     Starts recording <paramref name="scenes" /> (project-relative paths, each optionally followed by
        ///     <c>@variant</c>, see <see cref="AutoPlayerForSceneAttribute.Variant" />) one after another. Each clip is
        ///     posted with "[scene] <paramref name="comment" />" and cut after <paramref name="maxSeconds" />. With
        ///     <paramref name="fixedStep" />, clips are recorded in game time (see <see cref="AutoClipRunner.Run" />).
        /// </summary>
        /// <returns>A line to show the caller.</returns>
        public static string Start(string statusFile, string comment, float maxSeconds, bool fixedStep,
            params string[] scenes)
        {
            if (Load() is { finished: false })
                throw new InvalidOperationException("An AutoClip session is already running.");
            if (scenes == null || scenes.Length == 0) throw new ArgumentException("No scenes to record.", nameof(scenes));
            if (EditorApplication.isPlayingOrWillChangePlaymode)
                throw new InvalidOperationException("Leave Play mode before starting an AutoClip session.");

            var session = new Session
            {
                statusFile = Path.GetFullPath(statusFile),
                comment = comment ?? "",
                maxSeconds = maxSeconds,
                fixedStep = fixedStep,
                scenes = new List<SceneResult>()
            };
            foreach (var scene in scenes) session.scenes.Add(new SceneResult { scene = scene, status = "pending" });
            session.Enter(Phase.Open);
            Save(session);
            var timing = fixedStep ? "fixed step" : "real time";
            return $"Recording {scenes.Length} scene(s), up to {maxSeconds:0} s each ({timing}); status in {session.statusFile}";
        }

        private static void Tick()
        {
            var session = Load();
            if (session == null || session.finished) return;

            try
            {
                Step(session);
            }
            catch (Exception ex)
            {
                Debug.LogException(ex);
                Fail(session, ex.Message);
            }

            Save(session);
        }

        private static void Step(Session session)
        {
            var current = session.scenes[session.index];
            var elapsed = EditorApplication.timeSinceStartup - session.phaseStartedAt;

            switch (session.phase)
            {
                case Phase.Open:
                    if (EditorApplication.isPlayingOrWillChangePlaymode)
                    {
                        EditorApplication.ExitPlaymode();
                        return;
                    }

                    var (path, _) = Split(current.scene);
                    if (AssetDatabase.LoadAssetAtPath<SceneAsset>(path) == null)
                    {
                        Fail(session, "scene not found");
                        return;
                    }

                    EditorSceneManager.OpenScene(path, OpenSceneMode.Single);
                    current.status = "starting";
                    EditorApplication.EnterPlaymode();
                    session.Enter(Phase.Entering);
                    return;

                case Phase.Entering:
                    if (!EditorApplication.isPlaying)
                    {
                        if (elapsed > EnterTimeout) Fail(session, "Play mode did not start; check the console for compile errors");
                        return;
                    }

                    // Count the settle time from the first tick in Play mode, after the domain reload.
                    if (session.playingSince <= 0) session.playingSince = EditorApplication.timeSinceStartup;
                    if (EditorApplication.timeSinceStartup - session.playingSince < SettleSeconds) return;

                    AutoClipRunner.Run($"[{Label(current.scene)}] {session.comment}", session.maxSeconds, session.fixedStep,
                        Split(current.scene).variant);
                    current.status = "recording";
                    session.Enter(Phase.Recording);
                    return;

                case Phase.Recording:
                    if (!EditorApplication.isPlaying)
                    {
                        Fail(session, "Play mode stopped while recording");
                        return;
                    }

                    switch (AutoClipRunner.State)
                    {
                        case AutoClipRunner.RunState.Done:
                            session.scenes[session.index].clip = AutoClipRunner.ClipPath;
                            session.scenes[session.index].report = AutoClipRunner.Report;
                            Finish(session, "done", AutoClipRunner.Message);
                            return;
                        case AutoClipRunner.RunState.Failed:
                            Fail(session, AutoClipRunner.Message);
                            return;
                    }

                    var recordSeconds = session.fixedStep
                        ? session.maxSeconds * FixedStepSecondsPerClipSecond
                        : session.maxSeconds;
                    if (elapsed > recordSeconds + UploadAllowance)
                        Fail(session, $"timed out; last status: {AutoClipRunner.StatusLine}");
                    return;

                case Phase.Exiting:
                    if (EditorApplication.isPlayingOrWillChangePlaymode)
                    {
                        if (elapsed <= ExitTimeout) return;
                        // The remaining scenes cannot be opened while playing: give up on them.
                        Debug.LogError("[AutoClip] Play mode did not stop; ending the session.");
                        for (var i = session.index + 1; i < session.scenes.Count; i++)
                        {
                            session.scenes[i].status = "failed";
                            session.scenes[i].message = "skipped: Play mode did not stop after the previous scene";
                        }

                        session.finished = true;
                        return;
                    }

                    session.index++;
                    if (session.index < session.scenes.Count) session.Enter(Phase.Open);
                    else session.finished = true;
                    return;
            }
        }

        private static void Fail(Session session, string message)
        {
            Finish(session, "failed", message);
        }

        /// <summary>Records the current scene's result and leaves Play mode before the next one.</summary>
        private static void Finish(Session session, string status, string message)
        {
            var current = session.scenes[session.index];
            current.status = status;
            current.message = message;
            if (status == "failed") Debug.LogError($"[AutoClip] {current.scene}: {message}");

            if (EditorApplication.isPlayingOrWillChangePlaymode) EditorApplication.ExitPlaymode();
            session.Enter(Phase.Exiting);
        }

        /// <summary>"Assets/A.unity@codex" -> ("Assets/A.unity", "codex"); the variant is null when there is none.</summary>
        private static (string path, string variant) Split(string scene)
        {
            var at = scene.LastIndexOf('@');
            return at < 0 ? (scene, null) : (scene.Substring(0, at), scene.Substring(at + 1));
        }

        private static string Label(string scene)
        {
            var (scenePath, variant) = Split(scene);
            var label = scenePath.StartsWith("Assets/", StringComparison.Ordinal) ? scenePath.Substring(7) : scenePath;
            label = label.EndsWith(".unity", StringComparison.Ordinal) ? label.Substring(0, label.Length - 6) : label;
            return variant == null ? label : $"{label} ({variant})";
        }

        private static Session Load()
        {
            var json = SessionState.GetString(SessionKey, "");
            return string.IsNullOrEmpty(json) ? null : JsonUtility.FromJson<Session>(json);
        }

        private static void Save(Session session)
        {
            var json = JsonUtility.ToJson(session, true);
            if (json == SessionState.GetString(SessionKey, "")) return;
            SessionState.SetString(SessionKey, json);

            // Write, then swap in, so a reader never sees half a file.
            var temp = session.statusFile + ".tmp";
            File.WriteAllText(temp, json);
            if (File.Exists(session.statusFile)) File.Replace(temp, session.statusFile, null);
            else File.Move(temp, session.statusFile);
        }

        private static class Phase
        {
            public const string Open = "open";
            public const string Entering = "entering";
            public const string Recording = "recording";
            public const string Exiting = "exiting";
        }

        [Serializable]
        private class SceneResult
        {
            public string scene;
            public string status;
            public string message;
            public string clip;
            public ClipReport report;
        }

        [Serializable]
        private class Session
        {
            public bool finished;
            public string statusFile;
            public string comment;
            public float maxSeconds;
            public bool fixedStep;
            public List<SceneResult> scenes;
            public int index;
            public string phase;
            public double phaseStartedAt;
            public double playingSince;

            public void Enter(string next)
            {
                phase = next;
                phaseStartedAt = EditorApplication.timeSinceStartup;
                playingSince = 0;
            }
        }
    }
}
