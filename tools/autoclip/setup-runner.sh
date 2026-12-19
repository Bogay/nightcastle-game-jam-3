#!/usr/bin/env bash
# Sets up the self-hosted GitHub Actions runner for the Record Gameplay Clip workflow under a dedicated,
# unprivileged user, on an Arch Linux x64 host. Run it as root from a checkout of the game repo, with a fresh
# registration token (valid for an hour) in REG_TOKEN, for example:
#
#   sudo REG_TOKEN="$(gh api -X POST repos/OWNER/REPO/actions/runners/registration-token --jq .token)" \
#     bash tools/autoclip/setup-runner.sh
#
# Settings, all optional (environment variables):
#   REPO         owner/repo to register with; default: this checkout's origin remote.
#   RUNNER_USER  user the jobs run as; default: autoclip. Created if missing, with no sudo or extra groups.
#   RUNNER_NAME  runner name shown on GitHub; default: <hostname>-<RUNNER_USER>.
#
# The service is installed but NOT started: set Unity up for the runner user first (printed at the end).
# Running it again is safe: it keeps the user and the runner files, and registers again with --replace.
set -euo pipefail

RUNNER_VERSION=2.339.1
RUNNER_SHA256=54f810059f43463d2caf9d57fec2fc04fab8f57fd207c6d77be57ff7f07ba11f

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
RUNNER_USER="${RUNNER_USER:-autoclip}"
RUNNER_HOME="/home/$RUNNER_USER"
RUNNER_DIR="$RUNNER_HOME/actions-runner"
RUNNER_NAME="${RUNNER_NAME:-$(hostname)-$RUNNER_USER}"

[[ $EUID -eq 0 ]] || { echo "Run as root (sudo)." >&2; exit 1; }
[[ -n "${REG_TOKEN:-}" ]] || { echo "REG_TOKEN is not set: see the top of this script." >&2; exit 1; }
if [[ -z "${REPO:-}" ]]; then
  # The checkout belongs to another user; tell git that is expected.
  origin="$(git -c safe.directory='*' -C "$project_dir" remote get-url origin)"
  REPO="$(sed -E 's#^(https://github\.com/|git@github\.com:)##; s#\.git$##' <<<"$origin")"
fi
[[ $REPO =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "Can't tell the repo (got '$REPO'): set REPO=owner/repo." >&2; exit 1; }
editor_version="$(sed -n 's/^m_EditorVersion: //p' "$project_dir/ProjectSettings/ProjectVersion.txt")"

echo "==> Host packages (virtual display, software Vulkan, tools the workflow uses)"
pacman -S --needed --noconfirm xorg-server-xvfb vulkan-swrast ffmpeg jq uv git

echo "==> User $RUNNER_USER (no sudo, no extra groups)"
if ! id "$RUNNER_USER" &>/dev/null; then
  useradd --create-home --shell /bin/bash "$RUNNER_USER"
fi
chmod 700 "$RUNNER_HOME"
if id -nG "$RUNNER_USER" | grep -qwE 'wheel|sudo|docker'; then
  echo "WARNING: $RUNNER_USER is in a privileged group ($(id -nG "$RUNNER_USER")); jobs could gain root." >&2
fi

echo "==> Runner $RUNNER_VERSION"
as_runner() { sudo -u "$RUNNER_USER" -H "$@"; }
as_runner mkdir -p "$RUNNER_DIR"
cd "$RUNNER_DIR"
if [[ ! -x ./config.sh ]]; then
  tarball="actions-runner-linux-x64-$RUNNER_VERSION.tar.gz"
  as_runner curl -fsSL -o "$tarball" "https://github.com/actions/runner/releases/download/v$RUNNER_VERSION/$tarball"
  echo "$RUNNER_SHA256  $tarball" | sha256sum -c -
  as_runner tar xzf "$tarball"
  rm -f "$tarball"
fi

echo "==> Register with https://github.com/$REPO as $RUNNER_NAME"
as_runner ./config.sh --unattended --url "https://github.com/$REPO" --token "$REG_TOKEN" \
  --name "$RUNNER_NAME" --work _work --replace

echo "==> systemd service (installed, not started)"
if [[ ! -f .service ]]; then
  ./svc.sh install "$RUNNER_USER"
fi
unit="$(cat .service)"
systemctl stop "$unit" 2>/dev/null || true
systemctl disable "$unit" >/dev/null 2>&1 || true

# Defence in depth on top of the separate user: hide every other home folder, keep /usr, /boot and /etc
# read-only, give the jobs their own /tmp (Xvfb and the Editor share it, as they run in the same service),
# and block privilege gain (sudo, setuid binaries).
# Not set, because they stop the Editor from starting: GTK loads images through glycin, which runs its loaders
# in an unprivileged bwrap sandbox. ProtectKernelTunables and ProtectKernelLogs cover parts of /proc, so the
# kernel refuses bwrap's fresh /proc mount, and RestrictSUIDSGID's seccomp filter also breaks bwrap. GTK then
# aborts ("Loader process exited early") and the Editor exits within seconds of opening.
mkdir -p "/etc/systemd/system/$unit.d"
cat > "/etc/systemd/system/$unit.d/hardening.conf" <<EOF
[Service]
NoNewPrivileges=yes
ProtectHome=tmpfs
BindPaths=$RUNNER_HOME
ProtectSystem=full
PrivateTmp=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
ProtectClock=yes
LockPersonality=yes
UMask=0077
EOF
systemctl daemon-reload

echo "==> Unity CLI for $RUNNER_USER"
if ! as_runner bash -lc 'command -v unity' &>/dev/null; then
  as_runner bash -lc 'curl -fsSL https://unity.com/install.sh | bash'
fi

cat <<EOF

Done. The runner is registered but stopped. Before starting it, set Unity up for $RUNNER_USER in a terminal
(sign-in opens a browser; the Editor is several GB; accepting the terms shows them and asks you):

  sudo -iu $RUNNER_USER
  unity auth login
  unity license activate --personal --accept-eula
  unity install ${editor_version:-<the version in ProjectSettings/ProjectVersion.txt>}
  unity terms accept ${editor_version:-<that version>}
  exit

Then start it, and enable it at boot:

  sudo systemctl enable --now $unit
EOF
