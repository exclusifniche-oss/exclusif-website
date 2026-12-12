#!/usr/bin/env bash
#
# Exclusif frontend — one-command production deploy.
#
# Run this from the deployed working copy on the server (SSH, or a cPanel
# Git Version Control post-pull hook pointed at this script). Safe to
# re-run. Critically: if the build fails, this script exits non-zero
# WITHOUT touching tmp/restart.txt — cPanel's Passenger app manager keeps
# serving the last-known-good build until a new restart signal arrives, so
# a broken build can never take the live site down.
#
# The automatic deploy (.github/workflows/deploy.yml) builds on GitHub's
# runner, uploads the build and runs this with DEPLOY_PREBUILT (the
# uploaded .tgz) and DEPLOY_SHA (the commit it was built from): this host's
# 2 GB memory quota covers the live shop too, and a build here (~1.4 GB of
# mostly native compiler memory, whatever the heap cap) was SIGKILLed
# whenever the shop was busy (2026-10-31). Run by hand, without those, it
# still builds here as before.
#
# See docs/RUNBOOK.md for what to do if a step here fails mid-deploy.

set -euo pipefail
cd "$(dirname "$0")"

log() { echo "[deploy] $*"; }
fail() { echo "[deploy] ERROR: $*" >&2; exit 1; }

# This host's shared-hosting account enforces a 2GB Physical Memory Usage
# quota (cPanel → Resource Usage), separate from the nproc/thread cap below.
# A cap is still needed so a runaway build gets a clean JS heap-OOM instead
# of silently hitting the account's hard quota (confirmed live: a plain
# `next build` previously failed with `spawn ... EAGAIN`, a fork() refusal,
# not a JS heap OOM). 768 was tuned too low for the app's current size and
# started hitting real heap-OOM (confirmed live, 2026-09-30); 1536 leaves
# headroom under the 2GB quota for the process's non-heap footprint (native
# allocations, stack, etc.) while giving the build enough room to finish.
# `:=` only applies the default when the caller hasn't already exported
# their own NODE_OPTIONS, so this never overrides a deliberate choice.
: "${NODE_OPTIONS:=--max-old-space-size=1536}"
export NODE_OPTIONS

# On cPanel/CloudLinux, Node lives in a per-app virtualenv that must be
# sourced before `node`/`npm` are on PATH — the same
# `source ~/nodevenv/<app>/<ver>/bin/activate` line cPanel prints in
# "Setup Node.js App". Find and source it so this script can be run (or
# triggered by a Git post-pull hook) without activating the env by hand
# first. Picks the activate script under this app's own folder when there
# is one, else the venv of the only app on the account — never another
# app's (if this account also runs the Zurie shop, npm must not write into
# its node_modules); a highest-version tiebreak keeps it deterministic.
activate_cpanel_nodevenv() {
  local appdir; appdir="$(basename "$PWD")"
  local candidate apps
  candidate="$(ls -1 "$HOME/nodevenv/$appdir"/*/bin/activate 2>/dev/null | sort -V | tail -n1)"
  if [ -z "$candidate" ]; then
    apps="$(ls -1d "$HOME/nodevenv"/*/ 2>/dev/null | wc -l)"
    if [ "$apps" = "1" ]; then
      candidate="$(ls -1 "$HOME/nodevenv"/*/*/bin/activate 2>/dev/null | sort -V | tail -n1)"
    elif [ "$apps" -gt 1 ]; then
      log "No nodevenv for $appdir, and other apps have theirs — not borrowing one."
    fi
  fi
  [ -n "$candidate" ] && [ -s "$candidate" ] || return 1
  # The venv root (…/nodevenv/<app>/<ver>) — the selector guard below needs
  # it to know this host is CloudLinux and where the real modules live.
  CPANEL_NODEVENV="$(cd "$(dirname "$candidate")/.." && pwd)"
  log "Activating cPanel Node virtualenv: $candidate"
  # cPanel's own generated activate script references $CL_VIRTUAL_ENV (and
  # similar) without ever setting a default, which trips this script's own
  # `set -u` the instant it's sourced ("CL_VIRTUAL_ENV: unbound variable") —
  # found live on the actual host, not a hypothetical. Nounset is relaxed
  # only for the duration of this one `source` call, then restored, so the
  # rest of the script keeps its unbound-variable safety net.
  set +u
  # shellcheck disable=SC1090
  source "$candidate"
  set -u
}

# --- Activate the right Node version -------------------------------------
# Production host (cPanel nodevenv) first, then nvm for local/dev, then
# whatever `node` already happens to be on PATH.
if activate_cpanel_nodevenv; then
  :
elif [ -s "$HOME/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh"
  nvm use --silent "$(cat .nvmrc)" || nvm install --silent "$(cat .nvmrc)"
elif command -v node >/dev/null 2>&1; then
  log "No cPanel nodevenv or nvm — using whatever \`node\` is already on PATH."
else
  fail "no Node.js found (no cPanel nodevenv, no nvm, no node on PATH)."
fi
command -v node >/dev/null 2>&1 || fail "node is still not on PATH after activation."
log "Using Node: $(node -v), npm: $(npm -v)"

# --- One deploy at a time, and only the GitHub-built kind -------------------
# 2026-12-08, 4fe965e: two deploys ran at once in this folder — the puller
# unpacking GitHub's build, and something else building HERE (deploy.log:
# "Collecting page data", then "Could not find a production build in
# .next.build"). Each `rm -rf .next.build` wiped the other's: the unpack saw
# no DEPLOY_SHA ("it says 'nothing'"), the build lost its own output. The
# same overlap fits e626aa5's .next without BUILD_ID.
#
# So: a lock held for the whole run (kept across the re-exec below), and
# no build on this host unless asked for by hand — this account's memory
# quota SIGKILLs builds anyway (2026-10-31). Whatever still runs ./deploy.sh
# without a GitHub build (an old cron or cPanel hook) now leaves at once,
# before it touches the checkout.
if [ -z "${DEPLOY_PREBUILT:-}" ] && [ "${DEPLOY_ALLOW_SERVER_BUILD:-}" != "1" ]; then
  fail "no GitHub build given (DEPLOY_PREBUILT) — deploys come from the deploy-build branch via ~/bin/exclusif-pull-deploy.sh. Nothing was touched. To build here on purpose: DEPLOY_ALLOW_SERVER_BUILD=1 ./deploy.sh"
fi
if [ -z "${DEPLOY_LOCKED:-}" ]; then
  lock_dir="${HOME}/.exclusif-deploy"
  mkdir -p "$lock_dir"
  exec 8> "$lock_dir/deploy.lock"
  if command -v flock >/dev/null 2>&1; then
    flock -n 8 || fail "another deploy is running in this folder — this one stops without touching anything."
  elif ! mkdir "$lock_dir/deploy.lock.d" 2>/dev/null; then
    fail "another deploy is running (or $lock_dir/deploy.lock.d was left behind by a crash — remove it if no deploy runs)."
  else
    export DEPLOY_LOCK_RMDIR="$lock_dir/deploy.lock.d"
  fi
  # The re-exec below inherits fd 8, and with it the lock.
  export DEPLOY_LOCKED=1
fi
# The mkdir fallback's lock goes when this run ends (set again after the
# re-exec, which drops traps).
if [ -n "${DEPLOY_LOCK_RMDIR:-}" ]; then
  trap 'rmdir "$DEPLOY_LOCK_RMDIR" 2>/dev/null || true' EXIT
fi

# --- Pull latest -----------------------------------------------------------
if [ -n "${DEPLOY_SHA:-}" ] && ! [[ "$DEPLOY_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  fail "DEPLOY_SHA must be a full commit hash."
fi
log "Fetching latest main..."
git fetch origin main
# A prebuilt deploy checks out exactly the commit its build was made from,
# even if main has moved on since.
git reset --hard "${DEPLOY_SHA:-origin/main}"

# The pull above may have just replaced THIS FILE. Bash reads a script
# incrementally, by byte offset in the file it opened — so when the new
# copy is a different length, execution can resume in the middle of a
# line and do something nobody wrote. Re-running the new copy once, right
# here, is the only reliable guard; the marker stops it looping.
if [ -z "${DEPLOY_REEXEC:-}" ]; then
  log "Re-running the freshly pulled deploy script..."
  export DEPLOY_REEXEC=1
  exec bash "$0" "$@"
fi

# --- BFF session secret ---------------------------------------------------
# The BFF (src/lib/server/bff) encrypts each visitor's Laravel cookies into
# one cookie with this key. Generated ONCE and kept in .env.local (git
# ignores it, and `git reset --hard` above never touches it), so deploys and
# restarts don't sign anyone out. Never printed.
if [ ! -f .env.local ] || ! grep -q '^BFF_SESSION_SECRET=.\{32,\}' .env.local; then
  log "Creating BFF_SESSION_SECRET in .env.local (first deploy with the BFF)..."
  secret="$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")"
  [ -n "$secret" ] || fail "could not generate BFF_SESSION_SECRET."
  { [ -f .env.local ] && [ -n "$(tail -c1 .env.local)" ] && echo; echo "BFF_SESSION_SECRET=${secret}"; } >> .env.local
  unset secret
fi
# Secrets inside: readable by this account only.
chmod 600 .env.local

# --- CloudLinux selector guard ---------------------------------------------
# On CloudLinux (this host), the app root's node_modules is a SYMLINK into
# the selector's virtual environment ($CPANEL_NODEVENV/lib/node_modules),
# and Passenger refuses to start the app at all if a real directory sits
# there instead: "Cloudlinux NodeJS Selector demands to store node modules
# for application in separate folder (virtual environment) pointed by
# symlink called node_modules."
#
# 2026-11-12, 08:07 deploy: `npm prune --omit=dev` reified that symlink
# into a real directory ("npm warn reify Removing non-directory
# …/node_modules" in the puller log) and the deploy still reported
# success; every deploy after it failed with the selector error above.
# This guard makes that state loud and fatal instead of silent.
require_selector_symlink() {
  local when="$1"
  # No venv found at activation time — not a CloudLinux host (local dev,
  # CI); a real node_modules directory is simply normal there.
  [ -n "${CPANEL_NODEVENV:-}" ] || return 0
  if [ -L node_modules ]; then
    return 0
  fi
  if [ -e node_modules ]; then
    fail "node_modules is a real directory, not the CloudLinux selector's symlink ($when). Passenger will refuse to boot the app on the next restart. Do NOT npm install over it — run scripts/repair-node-modules.sh on the server to restore the symlink safely."
  fi
  fail "node_modules is missing ($when) although the selector venv exists at $CPANEL_NODEVENV. Run scripts/repair-node-modules.sh to recreate the symlink and reinstall."
}

# --- Dependencies ------------------------------------------------------
# One install for both deploy kinds, and it is the one that has always
# worked on this host: `npm install --include=dev`, writing THROUGH the
# selector's node_modules symlink into the virtual environment.
#
# Deliberately NO --omit=dev and NO `npm prune` (2026-11-12): the prune
# pass replaced the selector's symlink with a real directory and took the
# next deploy down — see the guard above for the whole story. The
# disk/memory saving of a dev-less install comes back only if it is done
# through the selector's own install path (the cPanel UI's "Run NPM
# Install" / cloudlinux-selector, which this account cannot script), so
# until then dev dependencies ride along: wasteful, and harmless.
require_selector_symlink "before installing dependencies"
log "Installing dependencies (including dev — see the CloudLinux note above)..."
npm install --include=dev
require_selector_symlink "after npm install (npm must never replace the symlink)"

# --- Build -----------------------------------------------------------------
# The new build goes into its OWN directory and is swapped in at the end.
#
# This used to move `.next` aside BEFORE building, which meant the running
# app lost its build directory for the whole length of the build — one to
# three minutes on this host — and every visitor in that window got
# Passenger's "We're sorry, but something went wrong" instead of the shop.
# Reported live on 2026-10-19, after a push auto-deployed.
#
# Building beside it costs nothing (next.config.ts reads NEXT_DIST_DIR) and
# the swap below is two renames, so the gap is milliseconds rather than
# minutes.
log "Preparing a fresh build directory..."
rm -rf .next.build

# --- Thread/CPU caps -------------------------------------------------------
# This host's shared-hosting account has a tight LVE `nproc` limit. Next.js's
# default build fans out one worker per CPU core, and each worker spawns
# further libuv threads — enough that the OS eventually refuses
# `uv_thread_create()` and Node aborts with SIGABRT (a thread-creation
# failure, NOT a JS heap OOM; confirmed live by the assertion
# `(0) == (uv_thread_create(t.get(), start_thread, this))` in
# node::WorkerThreadsTaskRunner::WorkerThreadsTaskRunner). Pinning the
# libuv threadpool to 1, disabling Next's telemetry child process, and
# forcing Next's own build worker count to 1 (via next.config.js's
# `experimental.cpus` and `experimental.workerThreads: false`, already set
# in this repo) together keep the build inside the account's budget.
#
# UV_THREADPOOL_SIZE must be set *before* node starts, so it goes here, not
# in next.config.js. `:=` respects a caller's deliberate override.
: "${UV_THREADPOOL_SIZE:=1}"
export UV_THREADPOOL_SIZE
export NEXT_TELEMETRY_DISABLED=1

if [ -n "${DEPLOY_PREBUILT:-}" ]; then
  # Built on GitHub's runner with this commit and this shop's NEXT_PUBLIC_
  # settings; it only has to be unpacked, and must be this commit's.
  [ -f "$DEPLOY_PREBUILT" ] || fail "prebuilt build $DEPLOY_PREBUILT not found — the live site is unaffected."
  log "Unpacking the build made on GitHub..."
  if ! tar -xzf "$DEPLOY_PREBUILT"; then
    rm -rf .next.build
    fail "could not unpack $DEPLOY_PREBUILT — the live site is unaffected."
  fi
  rm -f "$DEPLOY_PREBUILT"
  built_from="$(cat .next.build/DEPLOY_SHA 2>/dev/null || true)"
  if [ ! -f .next.build/BUILD_ID ] || [ "$built_from" != "$(git rev-parse HEAD)" ]; then
    rm -rf .next.build
    fail "the uploaded build is incomplete or not from $(git rev-parse --short HEAD) (it says '${built_from:-nothing}') — the live site is unaffected."
  fi
else
  log "Building (the live site keeps serving its current build meanwhile)..."
  if ! NEXT_DIST_DIR=.next.build npm run build; then
    rm -rf .next.build
    fail "build failed — leaving the currently-running app untouched. Fix the build and re-run ./deploy.sh; the live site is unaffected."
  fi
fi

# --- The swap ------------------------------------------------------------
# scripts/swap-build.sh (tested on a copy by scripts/test-swap.sh): the
# staged build is checked in full, renamed in with `mv -T`, and the LIVE
# .next is checked again — same BUILD_ID, server files present — before the
# restart below is ever signalled. Anything wrong undoes the swap while the
# old process is still serving (2026-12-08: e626aa5 swapped in a .next that
# Passenger could not boot, ~5 min down). The optimised-image cache is
# moved, not copied, into the new build (next/image re-optimises every
# picture otherwise; a carried entry cannot be stale — an uploaded file
# never changes under its URL). `.next.previous` is the rollback target.
# shellcheck source=scripts/swap-build.sh
source scripts/swap-build.sh
log "Swapping the new build in..."
# A prebuilt build must also be THIS commit's (its DEPLOY_SHA).
expected_sha=""
[ -n "${DEPLOY_PREBUILT:-}" ] && expected_sha="$(git rev-parse HEAD)"
swap_in_build .next.build "$expected_sha" ||
  fail "the new build was not swapped in — the live site keeps serving its current build, and no restart was signalled."

# --- Restart, then verify it actually came back up --------------------------
# Signalling a restart is not the same as a successful one: unlike a failed
# *build* above (caught before Passenger ever touches the running app), a
# process that fails to *boot* — found live, the exact way this bit once:
# a corrupted node_modules — takes the site down immediately, because
# Passenger tears down the old process as part of the reload instead of
# keeping it as a fallback. So this step doesn't just trust the restart
# signal; it actively confirms the new process is really serving requests,
# and rolls back to the last-known-good build if it isn't — the same
# "a bad deploy can never leave customers stuck" guarantee the build-failure
# case above already had, extended to cover a bad *boot* too.
# The very last thing before asking Passenger to reload: if anything in
# this run turned the selector's symlink into a real directory, restarting
# now would take the whole site down with the selector error — refuse
# instead, while the old process is still serving.
require_selector_symlink "before signalling the restart"
# Last gate: never signal a restart onto a .next without a complete build.
if ! final_problem="$(build_problem .next "$expected_sha")"; then
  roll_back_build || true
  fail "just before the restart, .next failed its check ($final_problem) — put the previous build back without restarting; the live process never saw it."
fi
mkdir -p tmp
touch tmp/restart.txt
log "Restart signalled — verifying the app actually came back up..."

health_url="${DEPLOY_HEALTH_URL:-https://exclusifniche.co.tz/api/health}"
site_base="${health_url%/api/health}"

# "Up" is not enough. On 2026-11-12 the health check said 200 while every
# page was blank in a real browser: the serving process and the files in
# .next were from DIFFERENT builds, so the HTML's own /_next/static/…
# scripts 404ed and the client crashed in the webpack runtime. The server's
# own records settled how: ~/.exclusif-deploy held last-ok and no last-failed —
# the deploy was recorded as a SUCCESS (swap done, health green, no
# rollback). The restart signal simply never reached every Node process,
# and a process from the old generation kept serving its HTML over the new
# disk for hours. This checks the thing that actually broke: the homepage's
# first referenced chunk file must be servable.
# Returns 0 = consistent, 1 = HTML served but its chunk 404s (stale
# process — a restart signal can fix it), 2 = could not fetch (transient).
serving_consistently() {
  local html chunk status
  html="$(curl -s --max-time 15 "$site_base/" || true)"
  [ -n "$html" ] || return 2
  chunk="$(printf '%s' "$html" | grep -o 'src="/_next/static/[^"]*\.js"' | head -n 1 | sed 's/^src="//; s/"$//')"
  # A page with no chunk references is an error page, not the app.
  [ -n "$chunk" ] || return 1
  # No `|| echo 000`: -w already prints 000 when curl fails, and the two
  # together logged "HTTP 000000" on the live host.
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$site_base$chunk" || true)"
  [ "${status:-000}" = "200" ] || return 1
  return 0
}

healthy=false
# 30 × 3 s: the old 15 × 2 s window was tight for a cold boot on this
# shared host. (Precaution, not the 2026-11-12 cause — that deploy's
# health passed; see above.) A boot that only needed a few more seconds
# would be "rolled back" for no reason, and a needless rollback walks
# through the same lazy-restart minefield as a deploy.
for attempt in $(seq 1 30); do
  sleep 3
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$health_url" || true)"
  status="${status:-000}"
  if [ "$status" = "200" ]; then
    healthy=true
    break
  fi
  # Say what is on disk each time, so a failed boot explains itself in the
  # log (2026-12-08: Passenger reported no build in .next, and the evidence
  # was deleted by the rollback).
  log "Health check attempt $attempt: got HTTP $status; .next/BUILD_ID is '$(cat .next/BUILD_ID 2> /dev/null || echo MISSING)', retrying..."
  # A process that failed to spawn once can stay failed until the next
  # restart signal: nudge Passenger again every fifth failure.
  if [ $((attempt % 5)) = 0 ]; then
    log "Re-signalling the restart."
    touch tmp/restart.txt
  fi
done

if [ "$healthy" = "true" ]; then
  log "Health check passed — verifying the served pages and the files on disk are one build..."
  healthy=false
  for attempt in $(seq 1 8); do
    rc=0
    serving_consistently || rc=$?
    if [ "$rc" = 0 ]; then
      healthy=true
      break
    elif [ "$rc" = 1 ]; then
      log "Served HTML references chunk files that do not resolve (attempt $attempt) — a stale process is still serving; re-signalling a restart."
      touch tmp/restart.txt
    else
      log "Could not fetch the homepage (attempt $attempt) — retrying."
    fi
    sleep 4
  done
fi

if [ "$healthy" != "true" ]; then
  log "The new build never served consistently — rolling back to the previous build."
  # roll_back_build keeps the failed build as .next.rejected (with its
  # listing in this log) and takes the image cache back with the old one.
  if roll_back_build; then
    touch tmp/restart.txt
    # The rollback has the same failure mode as the deploy: the restart
    # signal is lazy, and a process from the new build serving over the
    # restored old disk is exactly the blank-page state again. Verify, and
    # keep nudging until the two agree.
    rolled_back_ok=false
    for attempt in $(seq 1 8); do
      sleep 4
      rc=0
      serving_consistently || rc=$?
      if [ "$rc" = 0 ]; then
        rolled_back_ok=true
        break
      fi
      log "Rollback attempt $attempt: the served build and the disk still disagree — re-signalling a restart."
      touch tmp/restart.txt
    done
    if [ "$rolled_back_ok" = "true" ]; then
      fail "new build failed its serving checks (health at $health_url, or HTML whose chunks resolve) — rolled back to the previous build, which is serving consistently. Check logs/*.log before retrying."
    else
      fail "new build failed its serving checks AND the rollback still is not serving consistently — the site may be blank RIGHT NOW. Restart the Node.js app in cPanel immediately, then check logs/*.log."
    fi
  else
    fail "new build failed its serving checks AND no previous build existed to roll back to — the site may be down. Check logs immediately."
  fi
fi

rm -rf .next.previous
log "Deploy complete. Now at $(git rev-parse --short HEAD) ($(git log -1 --format=%s)). Health check passed."