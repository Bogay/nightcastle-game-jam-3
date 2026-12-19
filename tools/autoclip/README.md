# AutoClip: gameplay clips on every push

Taken from `Bogay/global-game-chain-runner` and changed to live **inside the game repo**: no separate runner repo,
no `GAME_REPO`, no state commits, no `forward` job, no patches. After each push to `main`, a self-hosted runner opens
the project in the Unity Editor, records a clip of each scene in `scenes.txt` while an AutoPlayer plays, has Claude
review the clips and posts them to Discord.

## What goes where

Copy this kit over the root of your Unity 6.7 project:

| Path | Purpose |
| --- | --- |
| `.github/workflows/record-clip.yml` | The workflow (one `record` job). |
| `.github/workflows/compile-check.yml` | Compile check on pull requests and pushes to `main`: a batch-mode import on the runner, compiler errors as annotations. |
| `Assets/AutoClip/` | The generic recorder package: `AutoClipRunner`, `AutoPlayer` base, `RandomInputAutoPlayer` fallback, `ClipProbe`, `ClipReport`, fixed-step capture, and `Editor/AutoClipSession`. Don't edit; it's shared code. |
| `Assets/AutoClipPlayers/` | Your per-scene AutoPlayers and probes (no asmdef, so they can call game code). `ExampleAutoPlayer.cs` is a template. |
| `tools/autoclip/scenes.txt` | Scenes to record, one path per line (`path@variant` for an extra clip). |
| `tools/autoclip/scenes-ignore.txt` | Scenes never reported as "changed but not recorded". |
| `tools/autoclip/features.json` | Features each scene's clip is expected to show (warnings only). |
| `tools/autoclip/packages.json` | Packages AutoClip needs. |
| `tools/autoclip/record-clip.sh` | Starts `AutoClipSession` in the running Editor and waits for its status file. |
| `tools/autoclip/clip-clock.sh` | In CI only: rewrites `Time.unscaled*`/`realtimeSinceStartup` reads to `AutoClip.ClipTime` so wall-clock timing follows game time in fixed-step clips. |
| `tools/autoclip/review/review_clips.py` | Claude review + Discord posting. `review/reference/<Scene_Path>.jpg` holds a known-good frame per scene (optional). |
| `tools/autoclip/review/scene_coverage.py` | Reports changed `.unity` scenes that are neither recorded nor ignored. |
| `tools/autoclip/setup-runner.sh` | Sets up the self-hosted runner under an unprivileged user (see Runner host). |

Also add `tools/autoclip/review/__pycache__/` to `.gitignore`.

## One-time project setup

1. Add the packages and the scoped registry (the workflow adds missing ones per run with a warning, but commit
   them):
   ```bash
   jq --slurpfile ours tools/autoclip/packages.json '
     .dependencies = ($ours[0].dependencies + .dependencies)
     | (.scopedRegistries // []) as $mine
     | .scopedRegistries = $mine + [($ours[0].scopedRegistries // [])[] | select(.url as $u | $mine | all(.url != $u))]
     | if .scopedRegistries == [] then del(.scopedRegistries) else . end' Packages/manifest.json > /tmp/m.json \
     && mv /tmp/m.json Packages/manifest.json
   ```
   `com.unity.pipeline` is pinned to `1.0.0-pre.1` from the old project; on Unity 6.7 prefer
   `unity pipeline install` in the project folder, which picks a compatible version, then drop that line from
   `packages.json`. InstantReplay comes from GitHub (`CyberAgentGameEntertainment/InstantReplay#release`). Its
   dependencies (`org.nuget.system.io.pipelines`, `org.nuget.system.threading.channels`) come from the UnityNuGet
   scoped registry, and its Discord sharing assembly, which `AutoClipRunner` uses, compiles only with the
   `com.unity.modules.unitywebrequest` module: without them packages fail to resolve, or `InstantReplay.Suite.Sharing`
   is missing. A project whose manifest lists no built-in modules (some templates) needs that module added.
2. Open the project once in Unity 6.7 and make sure it compiles; commit the `.meta` files Unity creates.
3. Turn off the startup "Packages with Errors" warning: in `ProjectSettings/PackageManagerSettings.asset`, set
   `oneTimePackageErrorsPopUpShown: 1` (add it under `oneTimeWarningShown` if missing), and commit it. Unity shows
   this modal warning on a project's first windowed open, likely for the unsigned `org.nuget` packages; it blocks the
   Editor, so AutoClip waits for an Editor that never stays ready. It is what the warning's "Dismiss Forever" button
   saves; the Package Manager window still lists the issues.
4. Edit `scenes.txt` (the default lists `Assets/Scenes/SampleScene.unity`), rename/adapt `ExampleAutoPlayer.cs`
   or delete it (scenes without an AutoPlayer get random gamepad input).
5. If the default branch isn't `main`, change `branches:` and `DEFAULT_BRANCH` in the workflow.

## Secrets (Settings → Secrets and variables → Actions)

| Secret | Purpose |
| --- | --- |
| `AUTOCLIP_DISCORD_WEBHOOK` | Public channel: push runs, and manual runs with `channel: public`. |
| `AUTOCLIP_DISCORD_WEBHOOK_TEST` | Test channel: manual runs by default, held-back clips, scene notices. |
| `ANTHROPIC_API_KEY` | Claude clip review. Without it clips are posted unreviewed. |

All optional: a channel without a webhook just isn't posted to (clips are still uploaded as artifacts).
`GITHUB_TOKEN` is enough for the checkout; no PAT needed.

## Runner host (self-hosted, Linux x64)

`tools/autoclip/setup-runner.sh` does the setup on an Arch host. From a checkout of the game repo:

```bash
sudo REG_TOKEN="$(gh api -X POST repos/OWNER/REPO/actions/runners/registration-token --jq .token)" \
  bash tools/autoclip/setup-runner.sh
```

It installs the host packages (`xorg-server-xvfb vulkan-swrast ffmpeg jq uv git`), creates an unprivileged
`autoclip` user, registers the runner under it (labels `self-hosted, Linux, X64`) and installs it as a systemd
service that hides other users' home folders and blocks privilege gain. It doesn't start the service: it prints
the Unity steps to run as `autoclip` first, then the command that starts it.

- The runner runs any workflow code the repo pushes, as its own user. Keep it off your own account, and on a public
  repo require approval for workflows from outside contributors' pull requests (Settings → Actions → General).
- The runner's user needs an activated Unity license (`unity auth login`, then `unity license activate` or sign in
  once in the Editor) and accepted Editor terms (`unity terms accept <version>`).
- The Unity CLI and the Editor version in `ProjectSettings/ProjectVersion.txt` are installed on first run if
  missing; `Library/` persists between runs.
- State (last recorded commit, feature-miss streaks, reported scenes) lives on the host in
  `<runner>/_work/<repo>/.autoclip-state/`, not in git. Delete it to start fresh.

## Writing AutoPlayers and probes

```csharp
[AutoPlayerForScene("Assets/Scenes/Level1.unity")]                    // main clip of the scene
[AutoPlayerForScene("Assets/Scenes/Level1.unity", Variant = "boss")]  // extra clip: list Level1.unity@boss
public sealed class Level1AutoPlayer : AutoPlayer
{
    public override IEnumerator Play() { /* drive the game; yield between steps */ yield break; }
    public override void Report(ClipReport report)
    {
        report.Metric("turns", 3);
        report.Feature("boss_fight", true); // features.json can expect it
        // report.Problem("...");           // holds the clip back from the public channel
    }
}
```

- Player order per scene: an `AutoPlayer` placed in the scene, one registered with `[AutoPlayerForScene]`, else
  `RandomInputAutoPlayer`. A variant with no registered player fails.
- Time input with `FrameSeconds`, not `Time.unscaledDeltaTime`.
- A `ClipProbe` subclass (public parameterless constructor) runs in every clip: `Begin`, `Frame`, `End(report)`.

## Recording modes

Default is fixed-step (`AUTOCLIP_FIXED_STEP: '1'`): one 1/30 s game step per rendered frame, piped to ffmpeg.
Smooth even on a software renderer, but silent and slow to record (up to ~20 s per clip second). Set it to `'0'`
for real-time clips with sound via InstantReplay on a runner with a GPU.

## Review

Unity only saves clips (`AUTOCLIP_POST=0`); `review_clips.py` holds a clip back (test channel, with the reason)
if the game reported a problem, the picture freezes, the screen goes black, or Claude (`claude-opus-5-5`, override
with `AUTOCLIP_REVIEW_MODEL`) sees a rendering fault. To add a reference frame:
`ffmpeg -ss 12 -i clip.mp4 -frames:v 1 -vf scale=1280:-2 -q:v 3 tools/autoclip/review/reference/Scenes_Level1.jpg`
(the scene path under `Assets/`, `/` → `_`).
