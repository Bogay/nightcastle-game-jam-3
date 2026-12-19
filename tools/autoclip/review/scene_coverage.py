"""Lists the game scenes a range of commits changed that the clips do not record, so a new feature is not missed.

The clips record only the scenes in scenes.txt: a feature added in another scene (a new menu, a story scene) never
shows in them, and nothing else says so. This compares the scenes changed between two game commits with
scenes.txt and scenes-ignore.txt, writes every such scene to the job summary, and posts the ones not reported
before to the test channel, once each (the state file keeps them). It only reports: what to record is up to people.

Needs git, and curl to post. Standard library only.

Environment:
  AUTOCLIP_WEBHOOK_TEST  Discord webhook of the test channel. Without it nothing is posted (the summary still is).
  GITHUB_STEP_SUMMARY    Set by GitHub Actions; the list goes there too.
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import os
import subprocess
import sys
from pathlib import Path

# A Discord message holds 2000 characters: list at most this many scenes by name.
MAX_LISTED = 15


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--game-dir", type=Path, required=True, help="the game checkout (shallow is fine)")
    parser.add_argument("--from", dest="base", required=True, help="the last recorded game commit")
    parser.add_argument("--to", dest="head", required=True, help="the game commit just recorded")
    parser.add_argument("--repo", required=True, help="OWNER/NAME of the game, for the links")
    parser.add_argument("--scenes", type=Path, required=True, help="scenes.txt: the scenes the clips record")
    parser.add_argument("--ignore", type=Path, required=True, help="scenes-ignore.txt: scenes never to report")
    parser.add_argument("--state", type=Path, required=True, help="JSON of the scenes reported before")
    parser.add_argument("--dry-run", action="store_true", help="print the message; post and save nothing")
    args = parser.parse_args()

    if args.base == args.head:
        print("No new game commits: nothing to compare.")
        return 0
    try:
        changed = changed_scenes(args.game_dir, args.base, args.head)
    except subprocess.CalledProcessError as error:
        # Only a report: never fail the run over it.
        print(f"::warning::Could not compare {args.base[:7]}..{args.head[:7]}: {(error.stderr or '').strip()[:300]}")
        return 0
    recorded = {line.split("@", 1)[0] for line in list_file(args.scenes)}
    ignored = list_file(args.ignore)
    unrecorded = [scene for scene in changed
                  if scene not in recorded and not any(fnmatch.fnmatchcase(scene, p) for p in ignored)]
    if not unrecorded:
        print(f"Every scene changed in {args.base[:7]}..{args.head[:7]} is recorded or ignored.")
        return 0

    reported = json.loads(args.state.read_text()) if args.state.exists() else {}
    new = [scene for scene in unrecorded if scene not in reported]
    compare = f"https://github.com/{args.repo}/compare/{args.base[:12]}...{args.head[:12]}"
    summary(unrecorded, changed, new, compare)
    if not new:
        print(f"Unrecorded scenes changed, all reported before: {', '.join(unrecorded)}")
        return 0

    message = notice(new, changed, compare, args.head)
    print(message)
    if args.dry_run:
        return 0
    if post(message):
        for scene in new:
            reported[scene] = args.head[:7]
        args.state.parent.mkdir(parents=True, exist_ok=True)
        args.state.write_text(json.dumps(reported, indent=2, sort_keys=True) + "\n")
    return 0


def changed_scenes(game_dir: Path, base: str, head: str) -> list[str]:
    """Scenes added or changed in base..head, compared tree to tree (a shallow checkout fetches base first)."""
    if subprocess.run(["git", "-C", str(game_dir), "cat-file", "-e", f"{base}^{{commit}}"],
                      capture_output=True).returncode != 0:
        subprocess.run(["git", "-C", str(game_dir), "fetch", "--quiet", "--depth=1", "origin", base],
                       check=True, capture_output=True, text=True)
    out = subprocess.run(
        ["git", "-C", str(game_dir), "diff", "--name-only", "--no-renames", "--diff-filter=AM", base, head,
         "--", "*.unity"],
        check=True, capture_output=True, text=True).stdout
    return [line for line in out.splitlines() if line]


def list_file(path: Path) -> list[str]:
    """Lines of a list file, without blank lines and # comments."""
    if not path.exists():
        return []
    lines = (line.split("#", 1)[0].strip() for line in path.read_text().splitlines())
    return [line for line in lines if line]


def notice(new: list[str], changed: list[str], compare: str, head: str) -> str:
    names = [f"`{scene.removeprefix('Assets/')}`" for scene in new[:MAX_LISTED]]
    if len(new) > MAX_LISTED:
        names.append(f"and {len(new) - MAX_LISTED} more")
    return (f"**Scenes changed but not recorded** (up to `{head[:7]}`, <{compare}>): {', '.join(names)}.\n"
            "A feature there does not show in the clips. Add the scene to `autoclip/scenes.txt` to record it, "
            "or to `autoclip/scenes-ignore.txt` to stop hearing of it. Each scene is reported once.")


def summary(unrecorded: list[str], changed: list[str], new: list[str], compare: str) -> None:
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if not path:
        return
    rows = "\n".join(f"| `{scene}` | {'new' if scene in new else 'reported before'} |" for scene in unrecorded)
    with open(path, "a") as out:
        out.write(f"### Scenes changed but not recorded\n\n[{len(changed)} scene(s) changed]({compare}); "
                  f"these are neither in scenes.txt nor ignored:\n\n| Scene | Notice |\n|---|---|\n{rows}\n\n")


def post(message: str) -> bool:
    webhook = os.environ.get("AUTOCLIP_WEBHOOK_TEST", "").strip()
    if not webhook:
        print("::warning::AUTOCLIP_WEBHOOK_TEST is not set: the notice was not posted.")
        return False
    payload = json.dumps({"content": message[:2000], "allowed_mentions": {"parse": []}})
    # The webhook URL is a secret: pass it on stdin, not on the command line.
    result = subprocess.run(
        ["curl", "--silent", "--show-error", "--fail-with-body", "--config", "-",
         "--form-string", f"payload_json={payload}"],
        input=f'url = "{webhook}"\n', capture_output=True, text=True)
    if result.returncode != 0:
        print(f"::warning::Discord rejected the notice: {(result.stderr or result.stdout).strip()[:300]}")
        return False
    return True


if __name__ == "__main__":
    sys.exit(main())
