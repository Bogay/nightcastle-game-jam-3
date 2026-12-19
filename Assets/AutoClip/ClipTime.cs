using UnityEngine;

namespace AutoClip
{
    /// <summary>
    ///     Stands in for <see cref="Time" />'s wall-clock values (unscaled time, real time since startup) in the game's
    ///     own scripts, so that what they time keeps game speed in a clip recorded in fixed steps.
    /// </summary>
    /// <remarks>
    ///     <para>
    ///         <see cref="Time.captureFramerate" /> slows <see cref="Time.deltaTime" /> to the clip's frame rate, but
    ///         <see cref="Time.unscaledDeltaTime" /> stays real time; on a machine that takes a quarter of a second
    ///         per frame, anything animated by it (UI, typing text, springs, flashes) plays several times too fast in
    ///         the clip. CI rewrites the game's reads of those properties to these (autoclip/clip-clock.sh).
    ///     </para>
    ///     <para>
    ///         While a fixed-step clip records, unscaled time advances by <see cref="Time.captureDeltaTime" /> each
    ///         frame, whatever <see cref="Time.timeScale" /> is, as it would in real-time play. Otherwise every
    ///         property returns Unity's own value.
    ///     </para>
    /// </remarks>
    public static class ClipTime
    {
        private static bool active;
        private static int startFrame;
        private static double startUnscaled;
        private static double startRealtime;

        // Lower case, to match the UnityEngine.Time properties they replace.
        public static float unscaledDeltaTime => active ? Time.captureDeltaTime : Time.unscaledDeltaTime;
        public static double unscaledTimeAsDouble => active ? startUnscaled + Elapsed : Time.unscaledTimeAsDouble;
        public static float unscaledTime => (float)unscaledTimeAsDouble;

        public static double realtimeSinceStartupAsDouble =>
            active ? startRealtime + Elapsed : Time.realtimeSinceStartupAsDouble;

        public static float realtimeSinceStartup => (float)realtimeSinceStartupAsDouble;

        private static double Elapsed => (Time.frameCount - startFrame) * (double)Time.captureDeltaTime;

        /// <summary>From this frame, unscaled time follows game time. Call once <see cref="Time.captureFramerate" /> is set.</summary>
        internal static void Begin()
        {
            startFrame = Time.frameCount;
            startUnscaled = Time.unscaledTimeAsDouble;
            startRealtime = Time.realtimeSinceStartupAsDouble;
            active = true;
        }

        /// <summary>Back to the wall clock, which jumps ahead by however long the clip took to record.</summary>
        internal static void End() => active = false;
    }
}
