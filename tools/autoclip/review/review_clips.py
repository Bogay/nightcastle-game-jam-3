# /// script
# requires-python = ">=3.10"
# dependencies = ["anthropic"]
# ///
"""Reviews recorded clips with Claude before they are posted, then posts each one to Discord.

A clip goes to the public channel only when it was asked for and the review finds nothing wrong; a clip that
looks broken (or that could not be reviewed) goes to the test channel, with the reason, so someone can look.

Reads the status file AutoClipSession writes (each scene's clip path). Needs ffmpeg and curl.

Environment:
  ANTHROPIC_API_KEY        Claude API key. Without it clips are posted unreviewed, as before the review existed.
  AUTOCLIP_WEBHOOK_PUBLIC  Discord webhook of the public channel.
  AUTOCLIP_WEBHOOK_TEST    Discord webhook of the test channel.
  AUTOCLIP_REVIEW_MODEL    Model to review with (default claude-opus-5-5).

Run with uv, which installs the dependency: uv run review_clips.py --status ... (see --help).
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

DEFAULT_MODEL = "claude-opus-5-5"
# Points in the clip to look at, as fractions of its length.
FRAME_POINTS = (0.15, 0.4, 0.65, 0.9)
FRAME_WIDTH = 1280
# A clip still for this share of its length counts as frozen.
FROZEN_SHARE = 0.8
# Black stretches at least this long are faults, except one that starts in the first seconds (a fade-in).
BLACK_SECONDS = 0.5
FADE_IN_SECONDS = 2.0
# A feature features.json expects that the clips of this many commits in a row did not show is posted to the test
# channel once, so a feature that stopped working (or an AutoPlayer that never reaches it) is noticed.
MISS_STREAK = 3
# Discord's upload limit for servers without boosts.
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
REFERENCE_DIR = Path(__file__).resolve().parent / "reference"
FEATURES_FILE = Path(__file__).resolve().parent.parent / "features.json"

SYSTEM_PROMPT = """\
You check gameplay clips of a Unity game before they are posted to the game team's public Discord channel. \
The clips are recorded automatically after each commit, on a virtual machine that renders with Mesa's software \
OpenGL driver, and some shaders do not work with that driver. When a commit changes something the recording \
relies on, the clip can come out wrong, and a wrong clip should be held back.

You are shown frames taken through one clip, and, when there is one, a frame from an earlier clip of the same scene \
that was known to look right. You may also get what the game reported while the clip was recorded: numbers such as \
turns played, and errors it logged. Errors alone are not a reason to hold a clip back, since games in development \
log many; hold it back when the errors show the game failed at what the frames should show (an exception every \
frame from the code that draws or moves things, say), or when they explain something wrong in the frames.

Hold the clip back ("broken") only for a recording or rendering fault, such as:
- sprites or props drawn as flat white, black or single-colour silhouettes instead of their textures;
- outlines or rim lights so thick or bright that they swallow the sprites;
- magenta or pink surfaces (a missing or failed shader);
- a black, blank or almost empty screen where the scene should be;
- every frame the same, so nothing moves (the game is frozen);
- torn, garbled, stretched, upside-down or wrongly coloured images;
- Unity error messages, a console or a compile-error overlay over the game.

Do not hold it back for changes the game's developers may have made on purpose: new or moved characters, props, \
levels, UI, lighting or colours, a different camera position, art that looks unfinished but is drawn with its \
textures, or differences from the reference frame that are not faults. The reference frame can be weeks old.

When you are not sure, say "ok": a clip held back by mistake costs more attention than a slightly odd clip posted. \
Give a one-sentence reason a developer can act on, naming what you saw and where."""

VERDICT_SCHEMA = {
    "type": "object",
    "properties": {
        "verdict": {"type": "string", "enum": ["ok", "broken"]},
        "reason": {"type": "string"},
    },
    "required": ["verdict", "reason"],
    "additionalProperties": False,
}


@dataclass
class Review:
    verdict: str  # "ok", "broken", or "unreviewed"
    reason: str


@dataclass
class Clip:
    name: str
    path: Path
    report: dict
    review: Review
    channel: str
    posted: str = "not posted"


def split_variant(scene: str) -> tuple[str, str]:
    """Assets/Game/Scenes/DungeonTest.unity@codex -> ("Assets/Game/Scenes/DungeonTest.unity", "codex"); "" without a variant."""
    path, _, variant = scene.partition("@")
    return path, variant


def short_name(scene: str) -> str:
    """Assets/Game/Scenes/DungeonTest.unity -> DungeonTest; with @codex -> DungeonTest (codex)"""
    path, variant = split_variant(scene)
    return f"{Path(path).stem} ({variant})" if variant else Path(path).stem


def run_header(args: argparse.Namespace, clips: list[Clip]) -> str:
    """The first lines of a channel's messages for this run: which commit, and which clips follow."""
    commit = args.commit[:7]
    if commit and args.repo:
        commit = f"[`{commit}`](<https://github.com/{args.repo}/commit/{args.commit}>)"
    elif commit:
        commit = f"`{commit}`"
    first = " ".join(part for part in ("🎬", f"**{args.repo}**" if args.repo else "", commit) if part)
    if args.comment:
        first += f": {args.comment}"
    names = ", ".join(short_name(clip.name) for clip in clips)
    second = f"{len(clips)} clips: {names}" if len(clips) > 1 else ""
    if args.run_url:
        second += (" · " if second else "") + f"[run log](<{args.run_url}>)"
    return first + ("\n" + second if second else "")


def clip_message(args: argparse.Namespace, clip: Clip, index: int, count: int) -> str:
    """One clip's message: the scene, its place in the run, and why it was held back if it was."""
    line = f"**{short_name(clip.name)}**"
    if count > 1:
        line += f" · {index}/{count}"
    if clip.review.verdict != "ok":
        label = "held back from the public channel" if args.channel == "public" else "may be broken"
        line = f"⚠️ {line} {label} ({clip.review.verdict}): {clip.review.reason}"
    return line


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--status", required=True, type=Path, help="AutoClipSession status file")
    parser.add_argument("--comment", default="", help="what the clips show, such as the commit's subject")
    parser.add_argument("--repo", default="", help="game repository (owner/name), for the commit link")
    parser.add_argument("--commit", default="", help="game commit SHA, shown and linked in the run's header")
    parser.add_argument("--run-url", default="", help="the workflow run, linked in the run's header")
    parser.add_argument("--channel", choices=["public", "test"], default="test",
                        help="channel the clips were meant for")
    parser.add_argument("--skipped-patches", type=Path,
                        help="file listing patches that no longer applied, one per line; any makes every clip broken")
    parser.add_argument("--misses", type=Path,
                        help="JSON file of the commits in a row each scene's expected features were not shown in; "
                             "updated with this run's clips")
    parser.add_argument("--no-post", action="store_true", help="review only; print where each clip would go")
    args = parser.parse_args()

    status = json.loads(args.status.read_text())
    expected = json.loads(FEATURES_FILE.read_text()) if FEATURES_FILE.exists() else {}
    skipped = []
    if args.skipped_patches and args.skipped_patches.exists():
        skipped = [line.strip() for line in args.skipped_patches.read_text().splitlines() if line.strip()]

    api_key = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    if not api_key and not skipped:
        warn("ANTHROPIC_API_KEY is not set; posting the clips without reviewing them.")

    held = 0
    held_scenes = []
    errors = 0
    summary = ["| Scene | Review | Expected features | Posted to |", "| --- | --- | --- | --- |"]
    details = []
    # Review every clip first, so each channel's messages can open with a header that lists them all.
    clips = []
    for scene in status.get("scenes", []):
        name = scene.get("scene", "?")
        clip = scene.get("clip")
        if scene.get("status") != "done" or not clip or not Path(clip).exists():
            print(f"{name}: no clip to post ({scene.get('status')}: {scene.get('message')})")
            continue

        report = scene.get("report") or {}
        if skipped:
            review = Review("broken", "the recorder's shader patch no longer applies to the game "
                                      f"({', '.join(skipped)}), so the clip may not look as it should")
        else:
            review = check_report(report) or check_picture(Path(clip))
            if review is None and api_key:
                review = review_clip(name, Path(clip), report)
            elif review is None:
                review = Review("ok", "not reviewed")

        channel = args.channel if review.verdict == "ok" else "test"
        if review.verdict != "ok":
            if args.channel == "public":
                held += 1
                held_scenes.append(name)
            warn(f"{name}: {review.verdict}: {review.reason}")
        else:
            print(f"{name}: ok: {review.reason}")
        clips.append(Clip(name, Path(clip), report, review, channel))

    for channel in ("public", "test"):
        batch = [clip for clip in clips if clip.channel == channel]
        if not batch:
            continue
        header = run_header(args, batch)
        messages = [clip_message(args, clip, i, len(batch)) for i, clip in enumerate(batch, 1)]
        if len(batch) == 1:
            messages[0] = header + "\n" + messages[0]
        else:
            messages.insert(0, header)
            batch = [None] + batch

        for message, clip in zip(messages, batch):
            if args.no_post:
                print(f"--- would post to {channel}:\n{message}\n---")
                if clip:
                    clip.posted = f"{channel} (not posted: --no-post)"
                continue
            try:
                post_to_discord(channel, message, clip.path if clip else None)
                if clip:
                    clip.posted = channel
                    print(f"{clip.name}: posted to the {channel} channel")
            except NoWebhook as error:
                # A channel without a webhook just isn't posted to; the clip is still uploaded as an artifact.
                what = clip.name if clip else f"the {channel} channel's header"
                print(f"{what}: not posted: {error}")
                if clip:
                    clip.posted = f"not posted: {error}"
            except RuntimeError as error:
                errors += 1
                what = clip.name if clip else f"the {channel} channel's header"
                print(f"::error::{what}: {error}")
                if clip:
                    clip.posted = f"not posted: {error}"

    misses = json.loads(args.misses.read_text()) if args.misses and args.misses.exists() else {}
    notices = []
    for clip in clips:
        notices += track_misses(misses, clip, expected.get(clip.name, []), args.commit[:7])
    if args.misses:
        args.misses.parent.mkdir(parents=True, exist_ok=True)
        args.misses.write_text(json.dumps(misses, indent=2, sort_keys=True) + "\n")
    for notice in notices:
        warn(notice)
        if args.no_post:
            print(f"--- would post to test:\n⚠️ {notice}\n---")
            continue
        try:
            post_to_discord("test", f"⚠️ {notice}", None)
        except NoWebhook:
            pass  # Already printed as a warning above.
        except RuntimeError as error:
            errors += 1
            print(f"::error::feature notice: {error}")

    for clip in clips:
        missing = missing_features(clip.report, expected.get(clip.name, []))
        if missing:
            warn(f"{clip.name}: the clip does not show {', '.join(missing)} (expected by features.json; not held back)")
        shown = f"not shown: {', '.join(missing)}" if missing else "all shown"
        summary.append(f"| {clip.name} | {clip.review.verdict}: {clip.review.reason} | {shown} | {clip.posted} |")
        if clip.report:
            details.append(f"- **{clip.name}**: {describe_report(clip.report)}")

    step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if step_summary:
        with open(step_summary, "a") as out:
            out.write("### Clip review\n\n" + "\n".join(summary) + "\n")
            if details:
                out.write("\n#### What the game reported\n\n" + "\n".join(details) + "\n")
    if held:
        print(f"{held} clip(s) held back from the public channel; see the test channel.")
    # The workflow keeps a held-back commit for another try once the recorder changes.
    github_output = os.environ.get("GITHUB_OUTPUT")
    if github_output:
        with open(github_output, "a") as out:
            out.write(f"held_back={held}\nheld_back_scenes={','.join(held_scenes)}\n")
    return 1 if errors else 0


def check_report(report: dict) -> Review | None:
    """Holds the clip back for problems the game reported."""
    problems = report.get("problems") or []
    if problems:
        return Review("broken", "; ".join(problems))
    return None


def missing_features(report: dict, expected: list[str]) -> list[str]:
    """Features features.json expects of the scene that the clip did not show. Only a warning: some depend on chance
    (the AutoPlayer's random cards may miss the enemy), so they never hold a clip back."""
    shown = {f["name"] for f in report.get("features") or [] if f.get("used")}
    return [feature for feature in expected if feature not in shown]


def track_misses(misses: dict, clip: Clip, expected: list[str], commit: str) -> list[str]:
    """Updates the streaks of commits whose clip did not show an expected feature; returns notices to post."""
    reported = {f["name"] for f in clip.report.get("features") or []}
    streaks = misses.setdefault(clip.name, {})
    for feature in list(streaks):
        if feature not in expected:
            del streaks[feature]
    notices = []
    for feature in missing_features(clip.report, expected):
        streak = streaks.setdefault(feature, [])
        if commit and streak and streak[-1] == commit:
            continue  # the same commit recorded again (a retry): not another miss
        streak.append(commit or "?")
        name = short_name(clip.name)
        if feature not in reported and len(streak) == 1:
            notices.append(f"**{name}**: nothing reports the feature `{feature}` that features.json expects; "
                           "check its name there, or the AutoPlayer or probe that should report it")
        elif len(streak) == MISS_STREAK:
            notices.append(f"**{name}** has not shown `{feature}` in the last {MISS_STREAK} clips "
                           f"({', '.join(streak)}); is it broken, or does the AutoPlayer no longer reach it?")
    for feature in expected:
        if feature not in missing_features(clip.report, expected):
            streaks.pop(feature, None)
    if not streaks:
        del misses[clip.name]
    return notices


def describe_report(report: dict) -> str:
    """One line on what the game reported, for the job summary and for Claude."""
    parts = [f"{f['name']} {'shown' if f.get('used') else 'not shown'}" for f in report.get("features") or []]
    parts += [f"{m['name']}={m['value']:g}" for m in report.get("metrics") or []]
    count = report.get("errorCount", 0)
    if count:
        kept = "; ".join(report.get("errors") or [])
        parts.append(f"{count} error(s) logged, such as: {kept}")
    return ", ".join(parts) or "nothing"


def review_clip(scene: str, clip: Path, report: dict) -> Review:
    """Asks Claude whether the clip shows a rendering or recording fault."""
    import anthropic

    duration = clip_duration(clip)
    with tempfile.TemporaryDirectory() as temp:
        frames = extract_frames(clip, duration, Path(temp))

        content: list[dict] = []
        reference = REFERENCE_DIR / f"{reference_name(scene)}.jpg"
        if reference.exists():
            content += [{"type": "text", "text": "Reference frame from an earlier clip that looked right:"},
                        image_block(reference)]
        else:
            content.append({"type": "text", "text": "There is no reference frame for this scene."})
        path, variant = split_variant(scene)
        if variant:
            content.append({"type": "text", "text": f"This clip is the \"{variant}\" variant of {path}: it shows one "
                            "feature of the scene, so it may differ from the reference more than usual."})
        content.append({"type": "text", "text": f"Frames from the new clip of {scene}, in order:"})
        content += [image_block(frame) for frame in frames]
        if report:
            content.append({"type": "text", "text": f"What the game reported during the clip: {describe_report(report)}"})
        content.append({"type": "text", "text": "Should this clip be held back?"})

    client = anthropic.Anthropic()
    try:
        response = client.beta.messages.create(
            model=os.environ.get("AUTOCLIP_REVIEW_MODEL", "").strip() or DEFAULT_MODEL,
            max_tokens=16000,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": content}],
            output_config={"format": {"type": "json_schema", "schema": VERDICT_SCHEMA}},
            # If the model declines, the API answers with a fallback model in the same call.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError:
        return Review("unreviewed", "the Claude API key was rejected")
    except anthropic.PermissionDeniedError as error:
        return Review("unreviewed", f"the Claude API refused the request: {error.message}")
    except anthropic.RateLimitError:
        return Review("unreviewed", "the Claude API is rate limited")
    except anthropic.APIStatusError as error:
        return Review("unreviewed", f"the Claude API returned {error.status_code}: {error.message}")
    except anthropic.APIConnectionError:
        return Review("unreviewed", "could not reach the Claude API")

    if response.stop_reason != "end_turn":
        return Review("unreviewed", f"the review stopped early ({response.stop_reason})")
    text = next((block.text for block in response.content if block.type == "text"), "")
    try:
        result = json.loads(text)
        return Review(result["verdict"], result["reason"].strip())
    except (json.JSONDecodeError, KeyError) as error:
        return Review("unreviewed", f"could not read the review ({error})")


def clip_duration(clip: Path) -> float:
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                      str(clip)]).strip())


def check_picture(clip: Path) -> Review | None:
    """Checks every frame for a frozen picture or black stretches; None when it finds neither."""
    duration = clip_duration(clip)
    filters = (f"freezedetect=n=0.001:d={duration * FROZEN_SHARE:.2f},"
               f"blackdetect=d={BLACK_SECONDS}:pix_th=0.10:pic_th=0.98")
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(clip), "-vf", filters, "-an", "-f", "null",
                          "-"], capture_output=True, text=True, check=True).stderr
    if "freeze_start" in log:
        return Review("broken", "the picture does not change for most of the clip, so the game seems frozen")
    for start, length in re.findall(r"black_start:([\d.]+) black_end:[\d.]+ black_duration:([\d.]+)", log):
        start, length = float(start), float(length)
        if start < FADE_IN_SECONDS and start + length < FADE_IN_SECONDS * 2:
            continue
        return Review("broken", f"the screen is black for {length:.1f} s from {start:.1f} s into the clip")
    return None


def extract_frames(clip: Path, duration: float, directory: Path) -> list[Path]:
    frames = []
    for i, point in enumerate(FRAME_POINTS):
        frame = directory / f"frame{i}.jpg"
        run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{duration * point:.2f}", "-i", str(clip),
             "-frames:v", "1", "-vf", f"scale={FRAME_WIDTH}:-2", "-q:v", "3", str(frame)])
        frames.append(frame)
    return frames


def image_block(path: Path) -> dict:
    data = base64.standard_b64encode(path.read_bytes()).decode("ascii")
    return {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}}


def reference_name(scene: str) -> str:
    """Assets/Game/Scenes/ArtTest.unity -> Game_Scenes_ArtTest (a variant shares its scene's reference)"""
    name = split_variant(scene)[0].removeprefix("Assets/").removesuffix(".unity")
    return name.replace("/", "_")


class NoWebhook(RuntimeError):
    """The channel has no webhook configured: skip it, it is not a failure."""


def post_to_discord(channel: str, message: str, clip: Path | None) -> None:
    """Posts a message, with the clip attached when there is one."""
    webhook = os.environ.get(f"AUTOCLIP_WEBHOOK_{channel.upper()}", "").strip()
    if not webhook:
        # Never fall back to the other channel: a test clip must not reach the public one.
        raise NoWebhook(f"no webhook for the {channel} channel")
    if clip and clip.stat().st_size > MAX_UPLOAD_BYTES:
        raise RuntimeError(f"{clip.name} is larger than Discord's {MAX_UPLOAD_BYTES // (1024 * 1024)} MiB limit")
    payload = json.dumps({"content": message[:2000], "allowed_mentions": {"parse": []}})
    form = ["--form-string", f"payload_json={payload}"]
    if clip:
        form += ["--form", f"files[0]=@{clip}"]
    # The webhook URL is a secret: pass it on stdin, not on the command line.
    result = subprocess.run(
        ["curl", "--silent", "--show-error", "--fail-with-body", "--config", "-", *form],
        input=f'url = "{webhook}"\n', capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"Discord rejected the upload: {(result.stderr or result.stdout).strip()[:300]}")


def run(command: list[str]) -> str:
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def warn(message: str) -> None:
    print(f"::warning::{message}")


if __name__ == "__main__":
    sys.exit(main())
