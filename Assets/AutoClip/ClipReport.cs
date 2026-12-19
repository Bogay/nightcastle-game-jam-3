using System;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;

namespace AutoClip
{
    /// <summary>
    ///     What happened in the game while a clip was recorded: numbers worth knowing (turns played, beats counted)
    ///     and problems found, written to the status file next to the clip so the clip can be checked before it is
    ///     posted. Filled in by the runner, the <see cref="AutoPlayer" /> and every <see cref="ClipProbe" />.
    /// </summary>
    /// <remarks>
    ///     A problem means the clip should not be posted publicly: report one only for something clearly wrong, such
    ///     as an AutoPlayer that could not play. Metrics are only shown to whoever checks the clip.
    /// </remarks>
    [Serializable]
    public sealed class ClipReport
    {
        // Logged errors kept in full; the rest are only counted.
        private const int MaxErrorsKept = 5;
        private const int MaxErrorLength = 300;

        // Fields, not properties, so that JsonUtility writes them.
        [SerializeField] private List<MetricEntry> metrics = new();
        [SerializeField] private List<FeatureEntry> features = new();
        [SerializeField] private List<string> problems = new();
        [SerializeField] private List<string> errors = new();
        [SerializeField] private int errorCount;

        /// <summary>Game seconds the clip covers.</summary>
        public float GameSeconds { get; internal set; }

        public IReadOnlyList<string> Problems => problems;

        /// <summary>Records a number, replacing an earlier one of the same name.</summary>
        public void Metric(string name, double value)
        {
            metrics.RemoveAll(m => m.name == name);
            metrics.Add(new MetricEntry { name = name, value = value });
        }

        /// <summary>
        ///     Records whether a game feature the scene has (dialogue, say) was shown in the clip. Features a scene's
        ///     clip must show are listed in autoclip/features.json; a clip without one is not posted publicly.
        ///     Reporting a feature again keeps it used once it was.
        /// </summary>
        public void Feature(string name, bool used)
        {
            var index = features.FindIndex(f => f.name == name);
            if (index >= 0) used |= features[index].used;
            if (index >= 0) features.RemoveAt(index);
            features.Add(new FeatureEntry { name = name, used = used });
        }

        /// <summary>Records something clearly wrong, which keeps the clip out of the public channel.</summary>
        public void Problem(string message)
        {
            problems.Add(message);
            Debug.LogWarning($"[AutoClip] Problem: {message}");
        }

        internal void Error(string message)
        {
            errorCount++;
            if (errors.Count >= MaxErrorsKept) return;
            message = message.Trim();
            if (message.Length > MaxErrorLength) message = message.Substring(0, MaxErrorLength) + "…";
            if (!errors.Contains(message)) errors.Add(message);
        }

        public override string ToString()
        {
            var parts = new List<string>();
            foreach (var f in features) parts.Add($"{f.name} {(f.used ? "shown" : "not shown")}");
            foreach (var m in metrics) parts.Add($"{m.name}={m.value.ToString("0.##", CultureInfo.InvariantCulture)}");
            if (errorCount > 0) parts.Add($"{errorCount} error(s) logged");
            if (problems.Count > 0) parts.Add($"problems: {string.Join("; ", problems)}");
            return string.Join(", ", parts);
        }

        [Serializable]
        private struct FeatureEntry
        {
            public string name;
            public bool used;
        }

        [Serializable]
        private struct MetricEntry
        {
            public string name;
            public double value;
        }
    }
}
