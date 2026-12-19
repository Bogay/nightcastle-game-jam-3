using System.Collections.Generic;
using UnityEngine;

namespace AutoClip
{
    /// <summary>
    ///     While <see cref="Time.captureFramerate" /> slows game time, keeps every playing AudioSource in step with
    ///     game time instead of the wall clock, and mutes the output.
    /// </summary>
    /// <remarks>
    ///     <see cref="Time.captureFramerate" /> slows <see cref="Time.time" /> but not audio or
    ///     <see cref="Time.unscaledTime" />, so game code that follows the music (a rhythm conductor reading
    ///     <see cref="AudioSource.timeSamples" />, say) would run at wall-clock speed. Each frame, before other
    ///     scripts update, this sets each source's pitch so its playback advances by the game time of the frame, and
    ///     moves it to where it should be. Pitch and volume are restored on <see cref="Dispose" />.
    /// </remarks>
    [DefaultExecutionOrder(-10000)]
    internal sealed class GameTimeAudio : MonoBehaviour
    {
        // AudioSource.pitch is limited to [-3, 3]; keep clear of zero, where playback stops.
        private const float MinPitch = 0.01f;
        private const float MaxPitch = 3f;

        private readonly Dictionary<AudioSource, Track> tracks = new();
        private float listenerVolume;

        public static GameTimeAudio Attach(GameObject host)
        {
            var follower = host.AddComponent<GameTimeAudio>();
            follower.listenerVolume = AudioListener.volume;
            AudioListener.volume = 0f;
            return follower;
        }

        public void Dispose()
        {
            foreach (var pair in tracks)
                if (pair.Key != null)
                    pair.Key.pitch = pair.Value.pitch;
            tracks.Clear();
            AudioListener.volume = listenerVolume;
            Destroy(this);
        }

        private void Update()
        {
            var gameDelta = Time.captureDeltaTime;
            var realDelta = Time.unscaledDeltaTime;
            if (gameDelta <= 0f || realDelta <= 0f) return;

            foreach (var source in FindObjectsByType<AudioSource>(FindObjectsInactive.Exclude, FindObjectsSortMode.None))
            {
                if (!source.isPlaying || source.clip == null) continue;
                var clip = source.clip;
                if (!tracks.TryGetValue(source, out var track) || track.clip != clip)
                {
                    // A source seen for the first time, or one that changed clip: start from where it is now.
                    var pitch = track.clip != null ? track.pitch : source.pitch;
                    track = new Track { clip = clip, pitch = pitch, position = source.timeSamples };
                }
                else
                {
                    track.position += gameDelta * track.pitch * clip.frequency;
                    if (track.position >= clip.samples)
                    {
                        if (source.loop) track.position %= clip.samples;
                        else track.position = clip.samples - 1;
                    }

                    source.timeSamples = Mathf.Clamp((int)track.position, 0, clip.samples - 1);
                }

                // Played at this pitch, the source covers this frame's game time in the frame's real time.
                source.pitch = Mathf.Clamp(track.pitch * gameDelta / realDelta, MinPitch, MaxPitch);
                tracks[source] = track;
            }
        }

        private struct Track
        {
            public AudioClip clip;
            public float pitch;
            public double position;
        }
    }
}
