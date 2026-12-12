#!/usr/bin/env bash
#
# One-off repair for the CloudLinux NodeJS Selector breakage of 2026-11-12:
# an `npm prune --omit=dev` in deploy.sh replaced the app root's
# node_modules SYMLINK (which the selector demands) with a real directory,
# after which every deploy failed with "Cloudlinux NodeJS Selector demands
# to store node modules for application in separate folder (virtual
# environment) pointed by symlink called node_modules."
#
# What this does, printing every step:
#   1. verify the selector's virtual environment exists
#   2. move the real node_modules directory ASIDE (kept, not deleted)
#   3. recreate the symlink the selector expects
#   4. install dependencies the selector way (venv activated, npm writing
#      through the symlink into the venv)
#   5. restart the app and verify /api/health AND that the served HTML's
#      chunk files actually resolve
#   6. on ANY failure: put the old directory back, restart, and say so
#
# The moved directory is deleted by YOU, only after the site is confirmed
# good — the script prints the exact command at the end.
#
# Run on the server, from anywhere:   bash scripts/repair-node-modules.sh
# Overrides: APP_DIR, NODEVENV_DIR, DEPLOY_HEALTH_URL.
set -euo pipefail

log() { echo "[repair $(date +%H:%M:%S)] $*"; }
# `exit` does not fire the ERR trap, so fail() rolls back by hand once the
# repair is armed (REPAIR_ARMED, set the moment the directory is moved).
REPAIR_ARMED=false
fail() {
  echo "[repair] ERROR: $*" >&2
  rollback
  exit 1
}
rollback() { :; } # replaced with the real one once there is something to roll back

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
cd "$APP_DIR"
log "App directory: $APP_DIR"

# --- 1. Find and verify the selector's virtual environment -----------------
if [ -n "${NODEVENV_DIR:-}" ]; then
  VENV="$NODEVENV_DIR"
else
  appname="$(basename "$APP_DIR")"
  # `|| true`: under pipefail an empty glob makes ls exit 2 and set -e
  # would kill the script before the "no venv" message below could.
  activate="$(ls -1 "$HOME/nodevenv/$appname"/*/bin/activate 2>/dev/null | sort -V | tail -n1 || true)"
  # Never another app's venv (this account may also run the Zurie shop):
  # the repair would reinstall that shop's node_modules.
  [ -n "$activate" ] || fail "no nodevenv for $appname under $HOME/nodevenv. Set NODEVENV_DIR to this app's venv explicitly."
  VENV="$(cd "$(dirname "$activate")/.." && pwd)"
fi
[ -s "$VENV/bin/activate" ] || fail "$VENV/bin/activate does not exist — wrong NODEVENV_DIR?"
log "Selector virtual environment: $VENV"

if [ ! -d "$VENV/lib/node_modules" ]; then
  log "$VENV/lib/node_modules does not exist yet — creating it (empty; the install below fills it)."
  mkdir -p "$VENV/lib/node_modules"
fi

# --- 2. Current state of node_modules --------------------------------------
if [ -L node_modules ]; then
  target="$(readlink node_modules)"
  log "node_modules is already a symlink -> $target"
  if [ "$(cd node_modules 2>/dev/null && pwd -P)" = "$(cd "$VENV/lib/node_modules" && pwd -P)" ]; then
    log "…and it points into the selector venv. Nothing to repair."
    exit 0
  fi
  fail "node_modules is a symlink but points somewhere unexpected ($target). Not touching it — resolve by hand."
fi
[ -e node_modules ] || fail "node_modules does not exist at all. Create the symlink and install:  ln -s \"$VENV/lib/node_modules\" node_modules && source \"$VENV/bin/activate\" && npm install --include=dev"
[ -d node_modules ] || fail "node_modules exists but is neither a directory nor a symlink. Not touching it."

SAVED="node_modules.reified.$(date +%Y%m%d-%H%M%S)"
log "node_modules is a real directory (the breakage). It will be moved to $SAVED — kept until you delete it."
log "NOTE: the running app is currently loading modules from this directory; expect the site to wobble for the minute or two until the restart below."

# --- Rollback on any failure from here on ----------------------------------
rolled=false
rollback() {
  [ "$REPAIR_ARMED" = true ] || return 0
  $rolled && return 0
  rolled=true
  echo
  log "!! A step failed — rolling back."
  [ -L node_modules ] && rm node_modules && log "removed the new symlink"
  if [ -d "$SAVED" ]; then
    mv "$SAVED" node_modules
    log "restored the previous node_modules directory from $SAVED"
  fi
  mkdir -p tmp && touch tmp/restart.txt
  log "restart signalled with the OLD modules back in place. The site should return to exactly its pre-repair state."
  log "Nothing was deleted. Read the messages above to see which step failed, then ask for help with that step."
}
trap 'rollback' ERR

# --- 3. Swap: directory aside, symlink in ----------------------------------
REPAIR_ARMED=true
mv node_modules "$SAVED"
log "moved node_modules -> $SAVED"
ln -s "$VENV/lib/node_modules" node_modules
log "created symlink node_modules -> $VENV/lib/node_modules"

# --- 4. Install the selector way -------------------------------------------
# The venv's activate script references unset variables; relax nounset for
# the one source call (same workaround as deploy.sh, found on this host).
set +u
# shellcheck disable=SC1090,SC1091
source "$VENV/bin/activate"
set -u
log "venv activated — node $(node -v), npm $(npm -v)"
log "npm install --include=dev (writes through the symlink into the venv; this is the install that has always worked here)..."
npm install --include=dev
[ -L node_modules ] || fail "npm replaced the symlink AGAIN during install — rolled back. Use the cPanel UI's 'Run NPM Install' instead and report this."
log "install done; node_modules is still the selector's symlink."

# --- 5. Restart and verify --------------------------------------------------
mkdir -p tmp
touch tmp/restart.txt
log "restart signalled; verifying…"

health_url="${DEPLOY_HEALTH_URL:-https://exclusifniche.co.tz/api/health}"
site_base="${health_url%/api/health}"

healthy=false
for attempt in $(seq 1 30); do
  sleep 3
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$health_url" || true)"
  status="${status:-000}"
  if [ "$status" = "200" ]; then
    healthy=true
    break
  fi
  log "health attempt $attempt: HTTP $status"
done
[ "$healthy" = "true" ] || fail "health check never returned 200 — rolled back."
log "health: 200"

# The 2026-11-12 lesson: a 200 health is not proof. The served HTML's own
# first chunk file must also resolve, or a stale process is still up.
consistent=false
for attempt in $(seq 1 8); do
  html="$(curl -s --max-time 15 "$site_base/" || true)"
  chunk="$(printf '%s' "$html" | grep -o 'src="/_next/static/[^"]*\.js"' | head -n 1 | sed 's/^src="//; s/"$//')"
  if [ -n "$chunk" ]; then
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$site_base$chunk" || true)"
    code="${code:-000}"
    if [ "$code" = "200" ]; then
      consistent=true
      break
    fi
    log "served-chunk attempt $attempt: $chunk -> $code; re-signalling restart"
    touch tmp/restart.txt
  else
    log "served-chunk attempt $attempt: could not read the homepage yet"
  fi
  sleep 4
done
[ "$consistent" = "true" ] || fail "the served HTML's chunks still do not resolve — rolled back."
log "served-chunk check: OK ($chunk)"

trap - ERR
echo
log "REPAIR COMPLETE."
log "node_modules is the selector's symlink again, the venv holds the packages, the app restarted, health and served chunks verified."
log "The old directory was kept at: $APP_DIR/$SAVED"
log "Click around the live site. When you are satisfied — and only then — delete it with:"
log "    rm -rf \"$APP_DIR/$SAVED\""
log "Then run the next deploy (or let the puller's cron do it) so the latest build goes out."
