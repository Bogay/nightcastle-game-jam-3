using System.Collections.Generic;
using UnityEngine;

namespace RiftV9
{
    // The four loops, victory accent and quake were rendered from V9's run.js.
    // Resolve local songs once per file, including absent optional overrides.
    [DisallowMultipleComponent]
    public sealed class RiftAudio : MonoBehaviour
    {
        const string Folder = "Rift/Music/";
        public const string ChristmasTheme = "stage3-christmas";
        const int ToneRate = 24000;
        static readonly string[] QueenThemes = { "change-frost", "change-inferno", "change-abyss" };
        readonly Dictionary<string, AudioClip> songs = new();
        readonly Dictionary<(float hz, int frames, int offset), AudioClip> tones = new();
        AudioClip chase, duel, vortex, victory, strike, rumble;
        AudioSource effects, current, outgoing;
        int[] cuts;
        int runLevel, section = -1;
        bool sound = true, suspended, inBackground, secondTrack, betweenAttacks;
        float lastProgress, fade, fadeDuration, outgoingGain, targetGain;

        void Awake()
        {
            effects = Source(false);
            current = Source(true);
            outgoing = Source(true);
            chase = Load("Chase");
            duel = Load("Duel");
            vortex = Load("Vortex");
            victory = Load("Victory");
            strike = Load("Strike");
            rumble = Load("Rumble");
        }

        AudioSource Source(bool loop)
        {
            var source = gameObject.AddComponent<AudioSource>();
            source.playOnAwake = false;
            source.spatialBlend = 0;
            source.loop = loop;
            return source;
        }

        static AudioClip Load(string key) => Resources.Load<AudioClip>(Folder + key);

        AudioClip Song(string key)
        {
            if (!songs.TryGetValue(key, out var clip))
                songs[key] = clip = Load(key);
            // New MP3 imports can have Preload Audio Data disabled.
            if (clip && clip.loadState == AudioDataLoadState.Unloaded)
                clip.LoadAudioData();
            return clip && clip.length > .1f && clip.loadState == AudioDataLoadState.Loaded ? clip : null;
        }

        public bool HasQueenThemes()
        {
            foreach (string key in QueenThemes)
                if (!Song(key)) return false;
            return true;
        }

        public bool HasMusic(string key)
        {
            if (string.IsNullOrEmpty(key)) return false;
            if (key.EndsWith(".mp3", System.StringComparison.Ordinal)) key = key.Substring(0, key.Length - 4);
            if (key == "change") return HasQueenThemes() || Song("change");
            return (key == "stage3a" || key == "stage3b" || key == ChristmasTheme) && Song(key);
        }

        public void SetSound(bool enabled)
        {
            sound = enabled;
            if (!enabled) Silence();
        }

        void Silence()
        {
            effects.Stop();
            SuspendMusic();
        }

        void OnApplicationPause(bool paused)
        {
            inBackground = paused;
            if (paused) Silence();
        }

        void SuspendMusic()
        {
            if (suspended) return;
            current.Pause();
            outgoing.Pause();
            suspended = true;
        }

        void ResetRun()
        {
            current.Stop();
            outgoing.Stop();
            current.clip = outgoing.clip = null;
            section = -1;
            runLevel = 0;
            suspended = secondTrack = betweenAttacks = false;
            lastProgress = 0;
        }

        // Leading silence keeps overlapping arpeggios sample-timed even on a slow frame.
        public void Tone(float hz, float duration = .15f, float delay = 0f)
        {
            if (!sound || inBackground || hz <= 0 || duration <= 0) return;
            int frames = Mathf.Max(1, Mathf.RoundToInt(duration * ToneRate));
            int offset = Mathf.Max(0, Mathf.RoundToInt(delay * ToneRate));
            var key = (hz, frames, offset);
            if (!tones.TryGetValue(key, out var clip))
            {
                var pcm = new float[offset + frames];
                float step = 2 * Mathf.PI * hz / ToneRate;
                float gain = .075f, decay = Mathf.Pow(.0001f / gain, 1f / frames);
                for (int i = 0; i < frames; ++i)
                {
                    float edge = Mathf.Clamp01(Mathf.Min(i, frames - 1 - i) / (.002f * ToneRate));
                    pcm[i + offset] = gain * Mathf.Sin(i * step) * edge;
                    gain *= decay;
                }
                clip = AudioClip.Create("Tone " + hz, pcm.Length, 1, ToneRate, false);
                clip.SetData(pcm, 0);
                tones.Add(key, clip);
            }
            effects.PlayOneShot(clip);
        }

        public void Rumble()
        {
            if (sound && !inBackground && rumble) effects.PlayOneShot(rumble);
        }

        AudioClip Theme(string phase)
        {
            switch (phase)
            {
                case null: case "": return chase;
                case "pulse": case "pull": case "cross": return vortex;
                case "slap": case "down": case "fall": return victory;
                default: return duel;
            }
        }

        public void Music(string mode, int level, float progress, int tier, string phase)
        {
            if (mode == "pause") { SuspendMusic(); return; }
            bool battle = !string.IsNullOrEmpty(phase);
            bool finale = mode == "movie" && battle && phase != "opening";
            if (mode != "play" && !finale)
            {
                if (runLevel != 0) ResetRun();
                return;
            }
            if (runLevel != level || progress < lastProgress - .01f)
            {
                ResetRun();
                runLevel = level;
            }

            lastProgress = progress;
            // V9 returns to the road after the first stun, then ends combat after fall.
            if (phase == "stun") betweenAttacks = true;
            if (phase == "fall") betweenAttacks = false;
            secondTrack |= progress >= .55f || betweenAttacks;
            if (!sound || inBackground) { SuspendMusic(); return; }

            AudioClip song = null;
            int segment = -1;
            if (tier >= 2 && tier <= 4 && (battle || (level != 3 && betweenAttacks)))
            {
                // The musician supplied three edits. Loop each file as-is, and
                // only estimate boundaries when using a one-file soundtrack.
                song = Song(QueenThemes[tier - 2]);
                if (!song)
                {
                    song = Song("change");
                    if (song) segment = tier - 2;
                }
            }
            if (!song && level == 3)
            {
                song = Song(secondTrack ? "stage3b" : "stage3a");
                if (!song) song = Song(secondTrack ? "stage3a" : "stage3b");
                if (!song) song = Song(ChristmasTheme);
            }
            // The original pauses its synthesized score during films, but leaves songs live.
            if (finale && !song) { SuspendMusic(); return; }
            var next = song ? song : Theme(phase);
            if (!next) return;
            if (suspended)
            {
                current.UnPause();
                outgoing.UnPause();
                suspended = false;
            }
            if (current.clip != next || section != segment)
            {
                if (segment >= 0 && cuts == null) cuts = FindCuts(next);
                (current, outgoing) = (outgoing, current);
                current.Stop();
                current.clip = next;
                section = segment;
                current.volume = 0;
                if (section >= 0) current.timeSamples = cuts[section];
                current.Play();
                if (next == victory && strike) effects.PlayOneShot(strike);
                fade = 0;
                outgoingGain = outgoing.volume;
                targetGain = song ? .36f : 1f;
                fadeDuration = !song ? .09f : !outgoing.clip ? .14f : section >= 0 ? .075f : .38f;
            }
            if (fade < 1)
            {
                fade = Mathf.Min(1, fade + Time.unscaledDeltaTime / fadeDuration);
                current.volume = targetGain * fade;
                outgoing.volume = outgoingGain * (1 - fade);
                if (fade >= 1) { outgoing.Stop(); outgoing.clip = null; }
            }
            if (section >= 0)
            {
                int at = current.timeSamples, from = cuts[section], to = cuts[section + 1];
                if (at >= to || at < from)
                    current.timeSamples = from + (at >= to ? at - to : at) % (to - from);
            }
        }

        // V9's optional change.mp3 contains all three queen themes. Match phrase
        // boundaries near the thirds using 25 ms energy and brightness measurements.
        static int[] FindCuts(AudioClip clip)
        {
            int n = clip.samples;
            var points = new[] { 0, n / 3, n * 2 / 3, n };
            if (clip.length < 9 || clip.loadType != AudioClipLoadType.DecompressOnLoad) return points;
            int size = Mathf.RoundToInt(clip.frequency / 40f);
            int radius = Mathf.Min(720, Mathf.FloorToInt(n * .11f / size));
            int span = Mathf.Min(72, radius), count = 2 * (radius + span) + 1;
            int stride = Mathf.Max(1, size / 96);
            var rms = new float[count];
            var color = new float[count];
            var pcm = new float[size * clip.channels];
            for (int cut = 1; cut <= 2; ++cut)
            {
                int center = Mathf.RoundToInt((float)points[cut] / size);
                int start = center - radius - span;
                float peak = 0;
                for (int i = 0; i < count; ++i)
                {
                    if (!clip.GetData(pcm, (start + i) * size)) return points;
                    float energy = 0, high = 0;
                    for (int j = 0; j + 1 < size; j += stride)
                    {
                        float sample = pcm[j * clip.channels];
                        float delta = sample - pcm[(j + 1) * clip.channels];
                        energy += sample * sample;
                        high += delta * delta;
                    }
                    rms[i] = Mathf.Sqrt(energy * stride / size);
                    color[i] = Mathf.Min(1, Mathf.Sqrt(high / (energy + .00001f)));
                    peak = Mathf.Max(peak, rms[i]);
                }
                if (peak < .0001f) continue;
                float best = .14f;
                for (int i = span; i < count - span; ++i)
                {
                    float before = 0, after = 0, brightness = 0;
                    for (int k = 0; k < span; ++k)
                    {
                        before += rms[i - k - 1];
                        after += rms[i + k];
                        brightness += color[i + k] - color[i - k - 1];
                    }
                    float change = Mathf.Abs(after - before) / (before + after + span * peak * .04f);
                    float onset = Mathf.Max(0, rms[i] - rms[i - 1]) / peak;
                    float distance = Mathf.Abs(i + start - center) / (float)radius;
                    float score = (change + Mathf.Abs(brightness) * 1.6f / span)
                        * (1 + onset * .8f) * (1 - distance * .55f);
                    if (score > best) { best = score; points[cut] = (i + start) * size; }
                }
            }
            return points;
        }

        void OnDisable()
        {
            if (effects) effects.Stop();
            if (current && outgoing) ResetRun();
        }

        void OnDestroy()
        {
            foreach (var clip in tones.Values) Destroy(clip);
        }
    }
}
