#!/usr/bin/env bash
# Records a clip of each scene while its AutoPlayer plays, and posts each one to Discord.
# Part of the AutoClip kit (tools/autoclip/), run by .github/workflows/record-clip.yml.
# The Editor does the work (AutoClip.Editor.AutoClipSession); this script starts it and waits.
# Needs a running Editor for this project. Run from the project folder.
# Usage: record-clip.sh "comment" max-seconds scene-path...
# AUTOCLIP_FIXED_STEP=0 records in real time, with sound; the default (1) records in game time, one rendered
# frame per video frame, for machines too slow to render the game in real time.
set -euo pipefail

if (($# < 3)); then
  echo "Usage: $0 \"comment\" max-seconds scene-path..." >&2
  exit 2
fi
comment=$1
max_seconds=$2
shift 2

status_file="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/autoclip-status.json"
rm -f "$status_file"

# Quote a string as a C# verbatim string.
cs_string() { printf '@"%s"' "${1//\"/\"\"}"; }

fixed_step=false
if [[ ${AUTOCLIP_FIXED_STEP:-1} != 0 ]]; then fixed_step=true; fi

args="$(cs_string "$status_file"), $(cs_string "$comment"), ${max_seconds}f, ${fixed_step}"
for scene in "$@"; do args+=", $(cs_string "$scene")"; done
unity --no-banner command script eval --result-only \
  --code "return AutoClip.Editor.AutoClipSession.Start(${args});"

# Watch the status file, not the Editor: each CLI request makes the Editor reset input devices,
# which would disturb the AutoPlayer while it records. The session times out each phase itself;
# this deadline only guards against an Editor that stopped updating.
# Fixed step may take up to 20 s per clip second (AutoClipSession.FixedStepSecondsPerClipSecond).
per_scene=$((max_seconds + 300))
if [[ $fixed_step == true ]]; then per_scene=$((max_seconds * 20 + 300)); fi
deadline=$((SECONDS + per_scene * $#))
reported=0
finished=false
while ((SECONDS < deadline)); do
  sleep 2
  # The Editor swaps the file in whole; skip a read that still fails.
  if ! state=$(jq -c . "$status_file" 2>/dev/null); then continue; fi

  # Report each scene once it is done or failed; scenes finish in order.
  mapfile -t results < <(jq -r '.scenes[] | select(.status == "done" or .status == "failed")
    | "\(.status | ascii_upcase) \(.scene): \(.message)"' <<<"$state")
  for ((i = reported; i < ${#results[@]}; i++)); do echo "${results[i]}"; done
  reported=${#results[@]}

  if [[ $(jq -r .finished <<<"$state") == true ]]; then
    finished=true
    break
  fi
done

if [[ $finished != true ]]; then
  echo "Timed out waiting for the Editor. Last status:" >&2
  cat "$status_file" >&2 2>/dev/null || true
  exit 1
fi

failed=$(jq '[.scenes[] | select(.status != "done")] | length' "$status_file")
total=$(jq '.scenes | length' "$status_file")
if ((failed > 0)); then
  echo "${failed} of ${total} scene(s) failed." >&2
  exit 1
fi
echo "All ${total} scene(s) recorded."
