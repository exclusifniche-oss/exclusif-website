#!/usr/bin/env bash
#
# The deploy's swap step, on its own so it can be tested on a copy
# (scripts/test-swap.sh) and checked on GitHub before a build is published.
# Sourced by deploy.sh (and by the deploy workflow); it defines functions
# only and does nothing by itself.
#
# Why it exists (2026-12-08, e626aa5): a deploy swapped in a .next that
# Passenger could not boot — "Could not find a production build in the
# '.next' directory" for 30/30 health checks — and was rolled back after
# about five minutes down. The staged build had passed a BUILD_ID check,
# but nothing looked at the LIVE .next after the renames, and a plain `mv`
# into a name that already exists moves the directory INSIDE it instead of
# replacing it. Now:
#   - the staged build is checked in full (BUILD_ID, server files, static,
#     manifests, the commit it was made from) before anything moves;
#   - every rename is `mv -T`, which refuses rather than nests;
#   - the live .next is checked again after the swap, and must carry the
#     very BUILD_ID that was staged — otherwise the swap is undone BEFORE
#     any restart is signalled, so the running process never notices;
#   - the optimised-image cache is MOVED, not copied (no doubling 150+ MB
#     on a quota'd account), never fails the deploy, and goes back with a
#     rollback;
#   - a rejected build is kept once (.next.rejected) with its listing in
#     the log, so the next failure explains itself.

# Prints what is wrong with a build directory and returns 1, or returns 0
# when it is a complete production build. With a sha, it must also be the
# build of that commit (DEPLOY_SHA, written by the deploy workflow).
build_problem() {
  local dir="$1" sha="${2:-}" file built_from
  [ -d "$dir" ] || { echo "$dir does not exist"; return 1; }
  [ -s "$dir/BUILD_ID" ] || { echo "$dir/BUILD_ID is missing or empty"; return 1; }
  for file in required-server-files.json routes-manifest.json prerender-manifest.json build-manifest.json; do
    [ -s "$dir/$file" ] || { echo "$dir/$file is missing"; return 1; }
  done
  [ -d "$dir/server/app" ] || [ -d "$dir/server/pages" ] ||
    { echo "$dir/server has neither app/ nor pages/"; return 1; }
  [ -d "$dir/static" ] || { echo "$dir/static is missing"; return 1; }
  if [ -n "$sha" ]; then
    built_from="$(tr -d ' \r\n' < "$dir/DEPLOY_SHA" 2>/dev/null || true)"
    [ "$built_from" = "$sha" ] || { echo "$dir was built from '${built_from:-nothing}', not $sha"; return 1; }
  fi
  return 0
}

swap_log() { echo "[deploy] $*"; }

# Moves the live optimised-image cache into the staged build. Never fatal:
# a cache that cannot move is simply rebuilt by the first visitors.
carry_image_cache() {
  local from="$1" to="$2"
  [ -d "$from/cache/images" ] || return 0
  [ ! -e "$to/cache/images" ] || return 0
  mkdir -p "$to/cache" 2> /dev/null || return 0
  if mv -T "$from/cache/images" "$to/cache/images" 2> /dev/null; then
    swap_log "Moved the optimised-image cache into the new build ($(du -sm "$to/cache/images" 2> /dev/null | cut -f1) MB)."
  else
    swap_log "Could not move the optimised-image cache — the new build starts it afresh."
  fi
  return 0
}

# Keeps one rejected build, with its listing, for the post-mortem.
keep_rejected() {
  local dir="$1"
  [ -d "$dir" ] || return 0
  swap_log "Rejected build kept as .next.rejected; its top level:"
  ls -la "$dir" 2> /dev/null | sed 's/^/[deploy]   /' || true
  rm -rf .next.rejected
  mv -T "$dir" .next.rejected 2> /dev/null || rm -rf "$dir"
}

# Swaps STAGED (default .next.build) in as .next, keeping the old build as
# .next.previous. Returns 0 with the new build live and verified, or 1 with
# the old build exactly where it was — in both cases NO restart has been
# signalled; that is the caller's next step only on 0.
swap_in_build() {
  local staged="${1:-.next.build}" sha="${2:-}" problem staged_id live_id
  if ! problem="$(build_problem "$staged" "$sha")"; then
    swap_log "The new build is incomplete: $problem — the live site is unaffected."
    keep_rejected "$staged"
    return 1
  fi
  staged_id="$(cat "$staged/BUILD_ID")"

  carry_image_cache .next "$staged"

  rm -rf .next.previous
  if [ -e .next.previous ]; then
    swap_log "Could not clear .next.previous — refusing to swap; the live site is unaffected."
    carry_image_cache "$staged" .next
    return 1
  fi
  if [ -e .next ] && ! mv -T .next .next.previous; then
    swap_log "Could not move the live build aside — refusing to swap; the live site is unaffected."
    carry_image_cache "$staged" .next
    return 1
  fi
  if ! mv -T "$staged" .next; then
    swap_log "Could not move the new build into place — putting the live build back."
    [ -e .next.previous ] && mv -T .next.previous .next
    return 1
  fi

  live_id="$(cat .next/BUILD_ID 2> /dev/null || true)"
  if ! problem="$(build_problem .next "$sha")" || [ "$live_id" != "$staged_id" ]; then
    swap_log "After the swap .next is not the staged build (${problem:-BUILD_ID '$live_id', staged '$staged_id'}) — undoing it before any restart."
    mv -T .next .next.undo 2> /dev/null || rm -rf .next
    if [ -e .next.previous ]; then
      mv -T .next.previous .next
      carry_image_cache .next.undo .next
    fi
    keep_rejected .next.undo
    return 1
  fi

  swap_log "Swapped in build $live_id — .next/BUILD_ID verified before the restart."
  return 0
}

# Puts .next.previous back as .next (after a failed boot), with the image
# cache. Returns 1 if there is nothing to roll back to.
roll_back_build() {
  [ -d .next.previous ] || return 1
  if [ -d .next ]; then
    carry_image_cache .next .next.previous
    keep_rejected .next
  fi
  mv -T .next.previous .next
}
