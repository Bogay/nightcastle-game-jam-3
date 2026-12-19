#!/usr/bin/env bash
# Makes the game's wall-clock timing follow game time while a clip is recorded in fixed steps: rewrites reads of
# Time.unscaledDeltaTime, Time.unscaledTime(AsDouble) and Time.realtimeSinceStartup(AsDouble) in the game's scripts
# to AutoClip.ClipTime, which returns Unity's own values except while such a clip records (see ClipTime.cs).
# For CI checkouts only: it edits the game's files. Skips AutoClip itself and scripts in an assembly definition's
# folder, which may not reference AutoClip.
# Usage: clip-clock.sh game-project-folder [autoclip-folder, default Assets/AutoClip]
set -euo pipefail
project=${1:?usage: $0 game-project-folder [autoclip-folder]}
autoclip=${2:-Assets/AutoClip}
cd "$project"

# Folders of assembly definitions other than AutoClip's: their scripts may not see AutoClip.ClipTime.
mapfile -t asm_dirs < <(find Assets -name '*.asmdef' -not -path "$autoclip/*" -printf '%h\n')
in_asm_dir() {
  local dir
  for dir in "${asm_dirs[@]}"; do [[ $1 == "$dir"/* ]] && return 0; done
  return 1
}

pattern='\bTime\.(unscaledDeltaTime|unscaledTimeAsDouble|unscaledTime|realtimeSinceStartupAsDouble|realtimeSinceStartup)\b'
changed=0
while IFS= read -r -d '' file; do
  case $file in "$autoclip"/* | Assets/AutoClipPlayers/*) continue ;; esac
  if in_asm_dir "$file"; then
    echo "Not rewritten (in an assembly definition's folder): $file"
    continue
  fi
  sed -i -E "s/(UnityEngine\.)?${pattern}/global::AutoClip.ClipTime.\2/g" "$file"
  changed=$((changed + 1))
done < <(grep -rlZE --include='*.cs' "$pattern" Assets || true)
echo "Game scripts now timed by AutoClip.ClipTime: ${changed}"
