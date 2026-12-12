#!/usr/bin/env bash
#
# The server's half of the deploy. GitHub builds the storefront and writes
# it to the orphan branch `deploy-build`; this script notices a new commit
# there, checks it is safe to install, and hands it to ./deploy.sh.
#
# It exists because this cPanel account refuses SSH logins, so nothing can
# push a deploy to it — but the checkout can still fetch from GitHub — this
# repo is public, so over https with no deploy key. Run it from cron every five minutes:
#
#   */5 * * * * /bin/bash -lc "$HOME/bin/exclusif-pull-deploy.sh" >/dev/null 2>&1
#
# Installed as ~/bin/exclusif-pull-deploy.sh — a COPY, not the one in the
# checkout, because a deploy resets the checkout and bash reads a script by
# byte offset as it runs. The copy cannot be rewritten underneath itself.
#
# Flags:
#   --dry-run   run every check, then stop before ./deploy.sh
#   --force     install even if this commit already succeeded or failed
#   --status    print what it knows and exit
#
# It is silent and writes nothing when there is nothing to do, so cron does
# not fill the log with "still the same commit" every five minutes.

set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/exclusifniche.co.tz_frontend}"
STATE_DIR="${STATE_DIR:-$HOME/.exclusif-deploy}"
LOG_FILE="${LOG_FILE:-$HOME/logs/exclusif-pull-deploy.log}"
BRANCH="deploy-build"
LOG_MAX_LINES=2000
KEEP_BUILDS=2

dry_run=false
force=false
status_only=false

usage() {
  sed -n '3,22p' "$0" | sed 's/^# \{0,1\}//'
}

for arg in "$@"; do
  case "$arg" in
    --dry-run) dry_run=true ;;
    --force) force=true ;;
    --status) status_only=true ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "unknown option: $arg (try --help)" >&2
      exit 2
      ;;
  esac
done

mkdir -p "$STATE_DIR" "$(dirname "$LOG_FILE")"

# Only the last 2000 lines are kept: this file is a record of deploys, not
# an archive, and the account has a disk quota like everything else here.
trim_log() {
  [ -f "$LOG_FILE" ] || return 0
  local trimmed
  trimmed="$(mktemp)"
  if tail -n "$LOG_MAX_LINES" "$LOG_FILE" > "$trimmed"; then
    mv "$trimmed" "$LOG_FILE"
  else
    rm -f "$trimmed"
  fi
}
trap trim_log EXIT

log() {
  local line
  line="$(date -u '+%Y-%m-%d %H:%M:%SZ')  $*"
  printf '%s\n' "$line" | tee -a "$LOG_FILE"
}

read_state() {
  cat "$STATE_DIR/$1" 2>/dev/null || true
}

remote_head() {
  git -C "$APP_DIR" ls-remote origin "refs/heads/$BRANCH" 2>/dev/null |
    awk 'NR == 1 { print $1 }'
}

# The fingerprint of this shop's public settings, computed exactly the way
# .github/workflows/deploy.yml computes the one it publishes. Both sides
# must agree or the comparison below is meaningless:
#   strip CR, drop blank and comment lines, keep NEXT_PUBLIC_ lines,
#   last occurrence of a key wins, sort -u, sha256.
# .env.local is read after .env.production, so it wins on a duplicate key —
# the same order Next.js itself applies.
public_env_hash() {
  local file
  {
    for file in "$APP_DIR/.env.production" "$APP_DIR/.env.local"; do
      if [ -f "$file" ]; then cat "$file"; fi
    done
  } | tr -d '\r' |
    sed -e '/^[[:space:]]*$/d' -e '/^[[:space:]]*#/d' |
    { grep '^NEXT_PUBLIC_' || true; } |
    awk -F= '{ seen[$1] = $0 } END { for (key in seen) print seen[key] }' |
    sort -u |
    sha256sum | cut -d' ' -f1
}

mark() {
  printf '%s\n' "$2" > "$STATE_DIR/$1"
}

# A failed commit is remembered so cron does not retry the same broken
# build every five minutes; --force is how you retry it deliberately.
abort() {
  mark last-failed "$HEAD_SHA"
  log "FAILED: $*"
  exit 1
}

if $status_only; then
  echo "app dir:           $APP_DIR"
  echo "last ok:           $(read_state last-ok || true)"
  echo "last failed:       $(read_state last-failed || true)"
  echo "deploy-build head: $(remote_head || true)"
  exit 0
fi

# One deploy at a time. A second cron tick during a slow build simply
# leaves; it will find the same commit waiting on its next run.
if ! command -v flock > /dev/null 2>&1; then
  log "FAILED: flock is not installed, so this cannot guarantee one deploy at a time. Refusing to run."
  exit 1
fi
exec 9> "$STATE_DIR/lock"
if ! flock -n 9; then
  exit 0
fi

[ -d "$APP_DIR/.git" ] || {
  log "FAILED: $APP_DIR is not a git checkout."
  exit 1
}

HEAD_SHA="$(remote_head)"
if [ -z "$HEAD_SHA" ]; then
  # Nothing published yet, or GitHub is unreachable this minute. Either way
  # there is nothing to install and nothing worth logging.
  exit 0
fi

if ! $force; then
  if [ "$HEAD_SHA" = "$(read_state last-ok)" ] || [ "$HEAD_SHA" = "$(read_state last-failed)" ]; then
    exit 0
  fi
fi

log "deploy-build is at ${HEAD_SHA:0:12} — checking it."

# Any unexpected error from here on (a full disk during the copy, say) is a
# failure of THIS commit too: mark it, or cron would retry it every five
# minutes (2026-12-08 review). --force still retries it deliberately.
trap 'mark last-failed "$HEAD_SHA"; log "FAILED: unexpected error on line $LINENO — marked ${HEAD_SHA:0:12} failed."' ERR

git -C "$APP_DIR" fetch --quiet --depth 1 origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" ||
  abort "could not fetch $BRANCH from GitHub."
git -C "$APP_DIR" fetch --quiet origin main ||
  abort "could not fetch main from GitHub."

incoming="$STATE_DIR/incoming"
rm -rf "$incoming"
mkdir -p "$incoming"

for file in manifest.json public-env.sha256 exclusif-build.tgz; do
  git -C "$APP_DIR" show "$HEAD_SHA:$file" > "$incoming/$file" ||
    abort "the published build has no $file."
done

# Enough JSON parsing for three known keys, rather than depending on jq
# being installed on a shared host.
sha="$(tr -d ' \t\r\n' < "$incoming/manifest.json" |
  sed -n 's/.*"sha":"\([0-9a-f]\{40\}\)".*/\1/p')"
[ -n "$sha" ] || abort "the manifest has no commit sha."
log "it says it was built from ${sha:0:12}."

# (a) Only a commit that is really on main. A build published from a branch
#     nobody reviewed, or from a commit force-pushed away since, must not
#     reach the shop.
git -C "$APP_DIR" cat-file -e "$sha^{commit}" 2> /dev/null ||
  abort "commit $sha is not in this checkout — it is not on main."
git -C "$APP_DIR" merge-base --is-ancestor "$sha" origin/main ||
  abort "commit $sha is not an ancestor of origin/main — refusing to install it."

# (b) The build has this shop's public settings baked into it. If the
#     server's env files have changed since, the bundle in that tarball
#     would quietly serve the old values.
expected_env="$(tr -d ' \r\n' < "$incoming/public-env.sha256")"
actual_env="$(public_env_hash)"
if [ "$expected_env" != "$actual_env" ]; then
  abort "the build's public settings do not match this server's (built ${expected_env:0:12}, here ${actual_env:0:12}). Update the repo variable STOREFRONT_PUBLIC_ENV to match .env.production/.env.local, then re-run the workflow."
fi

# (c) The tarball is the build the manifest describes.
packed_sha="$(tar -xzOf "$incoming/exclusif-build.tgz" .next.build/DEPLOY_SHA 2> /dev/null |
  tr -d ' \r\n' || true)"
[ "$packed_sha" = "$sha" ] ||
  abort "the tarball was built from '${packed_sha:-nothing}', not $sha."

log "checks passed."

if $dry_run; then
  log "dry run — stopping before ./deploy.sh."
  exit 0
fi

build_copy="$HOME/exclusif-build-$sha.tgz"
cp "$incoming/exclusif-build.tgz" "$build_copy"

log "running ./deploy.sh for ${sha:0:12}..."
# A login shell, so the account's cPanel nodevenv activates and node is on
# PATH — the same thing a cPanel Terminal gets. deploy.sh removes the
# tarball itself once it has unpacked it.
if bash -lc "cd $(printf '%q' "$APP_DIR") && chmod +x deploy.sh && DEPLOY_SHA=$sha DEPLOY_PREBUILT=$(printf '%q' "$build_copy") ./deploy.sh" >> "$LOG_FILE" 2>&1; then
  mark last-ok "$HEAD_SHA"
  rm -f "$STATE_DIR/last-failed"
  log "deployed ${sha:0:12}."
else
  abort "./deploy.sh failed for ${sha:0:12} — see the lines above. The live site was rolled back by deploy.sh itself if the new build did not boot."
fi

# Keep the two newest tarballs: one is usually gone already (deploy.sh
# deletes what it unpacks), the rest are leftovers from failed runs.
find "$HOME" -maxdepth 1 -name 'exclusif-build-*.tgz' -printf '%T@ %p\n' 2> /dev/null |
  sort -rn |
  tail -n "+$((KEEP_BUILDS + 1))" |
  cut -d' ' -f2- |
  while IFS= read -r stale; do rm -f "$stale"; done

rm -rf "$incoming"
