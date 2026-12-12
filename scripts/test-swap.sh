#!/usr/bin/env bash
#
# Tests the deploy's swap step (scripts/swap-build.sh) on a throwaway copy:
# fake builds in a temp folder, never the app. Run before pushing a change
# to the swap, and in CI:
#
#   bash scripts/test-swap.sh
#
# Exits non-zero on the first broken expectation.

set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/swap-build.sh
source "$here/swap-build.sh"

passed=0
check() {
  local name="$1"; shift
  if "$@"; then
    passed=$((passed + 1))
    echo "ok   $name"
  else
    echo "FAIL $name" >&2
    exit 1
  fi
}

# A complete fake build: BUILD_ID, manifests, server/app, static.
make_build() {
  local dir="$1" id="$2" sha="${3:-}"
  mkdir -p "$dir/server/app" "$dir/static/chunks"
  echo "$id" > "$dir/BUILD_ID"
  for file in required-server-files.json routes-manifest.json prerender-manifest.json build-manifest.json; do
    echo '{}' > "$dir/$file"
  done
  echo "page" > "$dir/server/app/index.html"
  [ -z "$sha" ] || echo "$sha" > "$dir/DEPLOY_SHA"
}

SHA="0123456789abcdef0123456789abcdef01234567"

fresh() {
  work="$(mktemp -d)"
  cd "$work"
  make_build .next OLD
  mkdir -p .next/cache/images
  echo "img" > .next/cache/images/a.webp
}

id_of() { cat "$1/BUILD_ID" 2> /dev/null || echo none; }

# 1. A complete build of this commit goes live, the old one is kept, the
#    image cache moves with it.
fresh
make_build .next.build NEW "$SHA"
check "complete build swaps in" swap_in_build .next.build "$SHA" > /dev/null
check "live .next is the new BUILD_ID" test "$(id_of .next)" = NEW
check "old build kept as .next.previous" test "$(id_of .next.previous)" = OLD
check "image cache moved into the new build" test -f .next/cache/images/a.webp
check "nothing nested inside .next" test ! -e .next/.next.build
check "no staged dir left behind" test ! -e .next.build

# 2. Rolling back restores the old build and its image cache.
check "roll back works" roll_back_build > /dev/null
check "rolled back to OLD" test "$(id_of .next)" = OLD
check "image cache came back" test -f .next/cache/images/a.webp
check "failed build kept for the post-mortem" test "$(id_of .next.rejected)" = NEW

# 3. A build without BUILD_ID never moves; the live site is untouched.
fresh
make_build .next.build NEW "$SHA"
rm .next.build/BUILD_ID
if swap_in_build .next.build "$SHA" > /dev/null; then check "missing BUILD_ID refused" false; fi
check "missing BUILD_ID: live untouched" test "$(id_of .next)" = OLD
check "missing BUILD_ID: cache untouched" test -f .next/cache/images/a.webp
check "missing BUILD_ID: no .next.previous made" test ! -e .next.previous

# 4. A build without its server files never moves.
fresh
make_build .next.build NEW "$SHA"
rm -rf .next.build/server
if swap_in_build .next.build "$SHA" > /dev/null; then check "missing server files refused" false; fi
check "missing server: live untouched" test "$(id_of .next)" = OLD

# 5. Another commit's build never moves.
fresh
make_build .next.build NEW "fedcba9876543210fedcba9876543210fedcba98"
if swap_in_build .next.build "$SHA" > /dev/null; then check "wrong commit refused" false; fi
check "wrong commit: live untouched" test "$(id_of .next)" = OLD

# 6. A stale .next.previous never makes the old build nest inside it.
fresh
make_build .next.previous STALE
make_build .next.build NEW "$SHA"
check "swap with a stale .next.previous" swap_in_build .next.build "$SHA" > /dev/null
check "stale previous replaced, not nested into" test "$(id_of .next.previous)" = OLD
check "no .next inside .next.previous" test ! -e .next.previous/.next

# 7. If the rename lands a .next without its BUILD_ID (the 2026-12-08
#    symptom), the swap is undone before any restart.
fresh
make_build .next.build NEW "$SHA"
(
  # A rename that loses BUILD_ID on the way into .next.
  mv() {
    command mv "$@"
    local last="${!#}"
    if [ "$last" = ".next" ] && [ -f .next/BUILD_ID ] && [ "$(cat .next/BUILD_ID)" = NEW ]; then
      rm -f .next/BUILD_ID
    fi
  }
  if swap_in_build .next.build "$SHA" > /dev/null; then exit 1; fi
) || check "a .next without BUILD_ID after the rename is caught" false
check "caught: the old build is live again" test "$(id_of .next)" = OLD
check "caught: its image cache is back" test -f .next/cache/images/a.webp
check "caught: the broken build is kept" test -d .next.rejected

# 8. A locally built tree (no DEPLOY_SHA) swaps when no sha is required.
fresh
make_build .next.build LOCAL
check "local build without a sha swaps in" swap_in_build .next.build "" > /dev/null
check "local build is live" test "$(id_of .next)" = LOCAL

echo "all $passed checks passed"
