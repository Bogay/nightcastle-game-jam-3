using System.Collections;
using UnityEngine;

namespace AutoClip
{
    /// <summary>
    ///     Plays the game by itself while a clip is recorded. Each game owner adds one subclass to the scene.
    ///     The clip ends when <see cref="Play" /> finishes or when the runner's time limit is reached.
    /// </summary>
    /// <remarks>
    ///     When the scene has no AutoPlayer, the runner falls back to <see cref="RandomInputAutoPlayer" />.
    /// </remarks>
    public abstract class AutoPlayer : MonoBehaviour
    {
        /// <summary>Drives the game, for example by sending input or calling game code. Runs as a coroutine.</summary>
        public abstract IEnumerator Play();

        /// <summary>
        ///     Called when the clip ends, before <see cref="Cleanup" />: add what the player did (turns played, say)
        ///     to the report, and a problem if it could not play, so a clip of a game that broke is not posted.
        /// </summary>
        public virtual void Report(ClipReport report)
        {
        }

        /// <summary>Called after the clip ends, also when the time limit cut <see cref="Play" /> short.</summary>
        public virtual void Cleanup()
        {
        }

        /// <summary>
        ///     Seconds of play this frame stands for: the fixed step while a clip is recorded in game time, else
        ///     real time (unaffected by <see cref="Time.timeScale" />). Use it to time input, so it holds up in both.
        /// </summary>
        protected static float FrameSeconds => Time.captureDeltaTime > 0f ? Time.captureDeltaTime : Time.unscaledDeltaTime;
    }
}
