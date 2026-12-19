using System.Collections;
using AutoClip;
using UnityEngine;

// Template: rename it, point the attribute at your scene, and drive the game in Play().
// Scenes without a registered AutoPlayer fall back to RandomInputAutoPlayer (random gamepad input).
// This folder has no assembly definition, so these scripts compile with the game's and can call game code.
[AutoPlayerForScene("Assets/Scenes/SampleScene.unity")] // a scene path, or just its name
public sealed class ExampleAutoPlayer : AutoPlayer
{
    private float played;
    private string problem;

    public override IEnumerator Play()
    {
        // Drive the game: call game code or queue input, and yield between steps.
        // Time things with FrameSeconds, not Time.unscaledDeltaTime, so they hold up in fixed-step recording.
        while (played < 20f)
        {
            played += FrameSeconds;
            yield return null;
        }
    }

    public override void Report(ClipReport report)
    {
        report.Metric("seconds_played", played);
        // report.Feature("jump", jumped);  // features.json can expect it for this scene
        if (problem != null) report.Problem(problem); // keeps the clip out of the public channel
    }
}
