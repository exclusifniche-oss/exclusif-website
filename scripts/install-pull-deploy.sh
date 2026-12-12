#!/usr/bin/env bash
#
# Installs the pull deployer on the server. Run it once from the checkout,
# in cPanel → Terminal:
#
#   cd ~/exclusifniche.co.tz_frontend && bash scripts/install-pull-deploy.sh
#
# It copies the script to ~/bin rather than running it from the checkout,
# because a deploy resets the checkout while the script is running and bash
# reads a script by byte offset as it goes — the copy cannot be rewritten
# underneath itself.
#
# It does NOT install the cron entry; it prints the line for you to add in
# cPanel → Cron Jobs, where the account's own cron lives.

set -euo pipefail

source_dir="$(cd "$(dirname "$0")" && pwd)"
source_script="$source_dir/pull-deploy.sh"
target_dir="$HOME/bin"
target="$target_dir/exclusif-pull-deploy.sh"

[ -f "$source_script" ] || {
  echo "ERROR: $source_script is missing — run this from the storefront checkout." >&2
  exit 1
}

mkdir -p "$target_dir" "$HOME/.exclusif-deploy" "$HOME/logs"
cp "$source_script" "$target"
chmod 700 "$target"

echo "Installed: $target"
echo "State:     $HOME/.exclusif-deploy"
echo "Log:       $HOME/logs/exclusif-pull-deploy.log"
echo
echo "Add this in cPanel → Cron Jobs (every five minutes):"
echo
echo "  */5 * * * * /bin/bash -lc \"\$HOME/bin/exclusif-pull-deploy.sh\" >/dev/null 2>&1"
echo
echo "Then check it by hand before leaving it to cron:"
echo
echo "  ~/bin/exclusif-pull-deploy.sh --status"
echo "  ~/bin/exclusif-pull-deploy.sh --dry-run"
echo
echo "Re-run this installer after any change to scripts/pull-deploy.sh —"
echo "the copy in ~/bin is what cron runs, and deploys never update it."
