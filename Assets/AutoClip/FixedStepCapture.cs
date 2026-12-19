using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using UnityEngine;
using Debug = UnityEngine.Debug;

namespace AutoClip
{
    /// <summary>
    ///     Records the screen one game step per video frame, by piping each frame to ffmpeg while
    ///     <see cref="Time.captureFramerate" /> holds game time to the clip's frame rate.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         For machines that cannot render the game in real time, such as a VM with software rendering: the game
    ///         runs slower than real time, but every video frame is a new game frame, so the clip plays smoothly.
    ///         InstantReplay cannot record this way, because it re-times frames to the wall clock.
    ///     </para>
    ///     <para>
    ///         The clip has no sound: audio is muted while recording, and <see cref="GameTimeAudio" /> slows it to
    ///         game time so that clocks that follow the music (such as a rhythm conductor) keep in step.
    ///     </para>
    ///     <para>Needs ffmpeg on the PATH, or its path in the AUTOCLIP_FFMPEG environment variable.</para>
    /// </remarks>
    internal sealed class FixedStepCapture : IDisposable
    {
        private const string FfmpegEnvVar = "AUTOCLIP_FFMPEG";

        private readonly int frameRate;
        private readonly int videoBitsPerSecond;
        private Process ffmpeg;
        private Stream input;
        private byte[] buffer;
        private int width, height;
        private Task<string> stderr;

        public FixedStepCapture(string outputPath, int frameRate, int videoBitsPerSecond)
        {
            OutputPath = outputPath;
            this.frameRate = frameRate;
            this.videoBitsPerSecond = videoBitsPerSecond;
        }

        public string OutputPath { get; }
        public int FrameCount { get; private set; }
        public double DurationSeconds => FrameCount / (double)frameRate;

        /// <summary>Captures the frame just rendered. Call it after the frame is drawn, at the end of the frame.</summary>
        public void CaptureFrame()
        {
            var texture = ScreenCapture.CaptureScreenshotAsTexture();
            try
            {
                if (ffmpeg == null) Start(texture.width, texture.height);
                else if (texture.width != width || texture.height != height)
                    throw new InvalidOperationException(
                        $"The screen changed size from {width}x{height} to {texture.width}x{texture.height} while recording.");

                var pixels = texture.GetPixels32();
                for (var i = 0; i < pixels.Length; i++)
                {
                    var p = pixels[i];
                    var o = i * 4;
                    buffer[o] = p.r;
                    buffer[o + 1] = p.g;
                    buffer[o + 2] = p.b;
                    buffer[o + 3] = p.a;
                }

                input.Write(buffer, 0, buffer.Length);
                FrameCount++;
            }
            finally
            {
                UnityEngine.Object.Destroy(texture);
            }
        }

        /// <summary>Finishes the file. Throws when ffmpeg fails.</summary>
        public async Task FinishAsync()
        {
            if (ffmpeg == null) throw new InvalidOperationException("No frames were captured.");
            input.Close();
            input = null;
            var process = ffmpeg;
            var log = await stderr;
            await Task.Run(() => process.WaitForExit());
            if (process.ExitCode != 0)
                throw new InvalidOperationException($"ffmpeg exited with code {process.ExitCode}: {Tail(log)}");
        }

        public void Dispose()
        {
            try
            {
                input?.Dispose();
                if (ffmpeg != null && !ffmpeg.HasExited) ffmpeg.Kill();
            }
            catch (Exception ex)
            {
                Debug.LogWarning($"[AutoClip] Could not stop ffmpeg: {ex.Message}");
            }

            ffmpeg?.Dispose();
            ffmpeg = null;
        }

        private void Start(int frameWidth, int frameHeight)
        {
            width = frameWidth;
            height = frameHeight;
            buffer = new byte[width * height * 4];
            Directory.CreateDirectory(Path.GetDirectoryName(OutputPath)!);

            var executable = Environment.GetEnvironmentVariable(FfmpegEnvVar);
            if (string.IsNullOrWhiteSpace(executable)) executable = "ffmpeg";
            // Unity's rows run bottom to top, hence vflip; yuv420p and faststart make the file play everywhere.
            var arguments = string.Join(" ",
                "-hide_banner -loglevel error -y",
                $"-f rawvideo -pix_fmt rgba -s {width}x{height} -r {frameRate} -i -",
                "-vf vflip -c:v libx264 -preset veryfast -pix_fmt yuv420p",
                $"-b:v {videoBitsPerSecond} -maxrate {videoBitsPerSecond} -bufsize {videoBitsPerSecond * 2}",
                $"-movflags +faststart \"{OutputPath}\"");
            ffmpeg = Process.Start(new ProcessStartInfo(executable, arguments)
            {
                RedirectStandardInput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            }) ?? throw new InvalidOperationException("Could not start ffmpeg.");
            input = ffmpeg.StandardInput.BaseStream;
            stderr = ffmpeg.StandardError.ReadToEndAsync();
        }

        private static string Tail(string text)
        {
            text = (text ?? "").Trim();
            return text.Length <= 500 ? text : "…" + text.Substring(text.Length - 500);
        }
    }
}
