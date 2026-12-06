#!/usr/bin/env bash
# Verifies that this fork's own features survived a rebase onto upstream.
# Run from anywhere inside the repo after every `git rebase upstream/main`:
#
#   nvm use   # Node 24 (see .nvmrc)
#   scripts/fork/verify-fork-features.sh
#
# Exits non-zero if any fork feature is missing. Pass --no-tests to skip the Jest run.

set -uo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT" || exit 1

failures=0
pass() { printf '  \033[32mOK\033[0m   %s\n' "$1"; }
fail() { printf '  \033[31mFAIL\033[0m %s\n' "$1"; failures=$((failures + 1)); }

# check <description> <file> <fixed-string>
check() {
  if [[ -f "$2" ]] && grep -qF -- "$3" "$2"; then pass "$1"; else fail "$1 ($2)"; fi
}

OVERLAY_BG="apps/browser/src/autofill/background/overlay.background.ts"
OVERLAY_CS="apps/browser/src/autofill/services/autofill-overlay-content.service.ts"
FORK_FILTER="apps/browser/src/autofill/fork/inline-menu-typed-filter.ts"
SETTINGS="libs/common/src/autofill/services/autofill-settings.service.ts"
FLAGS="libs/common/src/enums/feature-flag.enum.ts"

echo "Fork feature: inline-typed-filter (typing in a username field filters the inline menu)"
check "fork matcher module exists" "$FORK_FILTER" "export function filterInlineMenuCiphersByEnteredValue"
check "fork matcher does substring matching" "$FORK_FILTER" ".includes(normalizedEnteredValue)"
check "overlay background imports the fork matcher" "$OVERLAY_BG" 'from "../fork/inline-menu-typed-filter"'
check "overlay background still calls the matcher" "$OVERLAY_BG" "filterInlineMenuCiphersByEnteredValue("
check "content script still sends typed value to background" "$OVERLAY_CS" '"updateFocusedFieldValue"'
check "feature flag enabled by default" "$FLAGS" "[FeatureFlag.EnableInlineMenuFiltering]: true"
check "filter setting state defaults to on" "$SETTINGS" "map((enabled) => enabled ?? true)"
if grep -A8 'FILTER_INLINE_MENU_BY_FIELD_VALUE = new' "$SETTINGS" | grep -qF 'value ?? true'; then
  pass "filter setting deserializer defaults to on"
else
  fail "filter setting deserializer defaults to on ($SETTINGS)"
fi

echo "Fork feature: totp-filled-cipher (2FA menu narrowed to the login just filled)"
check "TOTP restriction is applied" "$OVERLAY_BG" "this.restrictTotpCiphersToFilledCipher("
check "filled cipher is recorded" "$OVERLAY_BG" "this.recordFilledCipherForTab("

if [[ "${1:-}" != "--no-tests" ]]; then
  echo "Running fork feature tests (Node $(node -v))"
  if (cd apps/browser && npx jest --silent \
    src/autofill/fork \
    src/autofill/background/overlay.background.spec.ts \
    -t "filterInlineMenuCiphersByEnteredValue|filtering the inline menu ciphers|restricting verification code ciphers" \
    >/tmp/fork-feature-tests.log 2>&1); then
    pass "browser fork tests"
  else
    fail "browser fork tests (see /tmp/fork-feature-tests.log)"
  fi
  if (cd libs/common && npx jest --silent src/autofill/services/autofill-settings.service.spec.ts \
    >>/tmp/fork-feature-tests.log 2>&1); then
    pass "settings default tests"
  else
    fail "settings default tests (see /tmp/fork-feature-tests.log)"
  fi
fi

if ((failures > 0)); then
  echo
  echo "$failures fork check(s) failed. Upstream probably overwrote a FORK: change during the rebase."
  echo "Search for 'FORK:' and see SYNC_WORKFLOW.md > Fork Features That Must Survive a Rebase."
  exit 1
fi
echo
echo "All fork features present."
