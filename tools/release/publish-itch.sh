#!/usr/bin/env bash
# Builds the WebGL player and publishes it to itch.io with butler. Runs on your own machine, so the itch.io
# API key never goes to GitHub or the CI runner.
#
#   tools/release/publish-itch.sh <user/game>     # e.g. bogay/nightcastle, from https://bogay.itch.io/nightcastle
#
# One-time setup:
#   - Install butler (https://itch.io/docs/butler/installing.html) and run `butler login` once. Or keep the key
#     elsewhere (a password manager, the keyring) and pass it in BUTLER_API_KEY for the run.
#   - Install the Editor's Web Build Support module: unity install-modules --module webgl
#   - Create the game page on itch.io first (Kind of project: HTML). After the first push, tick
#     "This file will be played in the browser" on the uploaded html5 file, once.
#
# Settings, all optional (environment variables):
#   ITCH_TARGET   user/game, when not given as the argument.
#   ITCH_CHANNEL  butler channel; default html5.
#   ALLOW_DIRTY=1 publish with uncommitted changes (the version is then marked -dirty).
#   DRY_RUN=1     build, but don't push.
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
profile="Assets/Settings/Build Profiles/WebGL.asset"
output="$project_dir/Builds/WebGL"
target="${1:-${ITCH_TARGET:-}}"
channel="${ITCH_CHANNEL:-html5}"

die() { echo "error: $*" >&2; exit 1; }

[[ -n $target ]] || die "give the itch.io game as user/game (e.g. bogay/nightcastle), or set ITCH_TARGET."
[[ $target =~ ^[A-Za-z0-9_-]+/[A-Za-z0-9_-]+$ ]] || die "'$target' isn't user/game."
command -v unity >/dev/null || die "the unity CLI isn't installed: https://unity.com/install.sh"
[[ -f "$project_dir/$profile" ]] || die "no build profile at $profile."
if [[ ${DRY_RUN:-0} != 1 ]]; then
  command -v butler >/dev/null || die "butler isn't installed: https://itch.io/docs/butler/installing.html"
  if [[ -z ${BUTLER_API_KEY:-} && ! -s "${XDG_CONFIG_HOME:-$HOME/.config}/itch/butler_creds" ]]; then
    die "butler isn't logged in: run 'butler login' once, or set BUTLER_API_KEY."
  fi
fi

cd "$project_dir"
if [[ -n "$(git status --porcelain)" && ${ALLOW_DIRTY:-0} != 1 ]]; then
  git status --short >&2
  die "uncommitted changes: commit them first, so the release matches a commit (or set ALLOW_DIRTY=1)."
fi
version="$(git describe --tags --always --dirty)"

echo "==> Building WebGL ($version)"
rm -rf "$output"
build_args=(--profile "$profile" --output "$output" --no-provenance)
if [[ ${ALLOW_DIRTY:-0} == 1 ]]; then build_args+=(--allow-dirty-build); fi
unity --no-banner build "$project_dir" "${build_args[@]}"
[[ -f "$output/index.html" ]] || die "the build finished but $output/index.html is missing."

if [[ ${DRY_RUN:-0} == 1 ]]; then
  echo "==> DRY_RUN=1: built $output, not pushed."
  exit 0
fi

echo "==> Pushing to $target:$channel"
butler push "$output" "$target:$channel" --userversion "$version"
butler status "$target:$channel"
echo "==> Published $version: https://${target%%/*}.itch.io/${target#*/}"
