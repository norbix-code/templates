#!/usr/bin/env bash
# Checks of pick-apps.sh. Run: .github/demos/pick-apps.test.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
export APPS="pawbook electron shoebox"
fail=0
check() { # <what> <expected> <messages>
  local got; got="$(MESSAGES="$3" ./pick-apps.sh)"
  if [ "$got" = "$2" ]; then echo "ok    $1"; else echo "FAIL  $1: got $got, expected $2"; fail=1; fi
}
check "a regular commit"                '[]'                              "Pawbook: fix the booking form"
check "one app"                         '["pawbook"]'                     "Fix the booking form #pawbook"
check "two apps"                        '["pawbook","electron"]'          "New banner #electron #pawbook"
check "all"                             '["pawbook","electron","shoebox"]' "New banner everywhere #all"
check "a tag in the body"               '["shoebox"]'                     $'Receipts: new seed data\n\nRedeploy #shoebox.'
check "a tag at the start of a line"    '["shoebox"]'                     $'Receipts\n\n#shoebox'
check "several commits in one push"     '["pawbook","shoebox"]'           $'One #pawbook\nTwo\nThree #shoebox'
check "capital letters"                 '["pawbook"]'                     "Fix #Pawbook"
check "a tag followed by punctuation"   '["pawbook"]'                     "Fix (#pawbook)."$'\n'"and #pawbook, done"
check "an issue number is not a tag"    '[]'                              "Fix the form (#12), see devops#384 and templates#pawbook"
check "an unknown name is not a tag"    '[]'                              "Not an app #potted #pawbooks #paw"
check "a longer name does not match"    '[]'                              "#pawbook-old #allofit"
check "a hostile message is only text"  '[]'                              '#$(touch /tmp/x) #`id` #"; rm -rf . #../pawbook'
got="$(ASKED="electron" ./pick-apps.sh)";       [ "$got" = '["electron"]' ] && echo "ok    by hand: one app" || { echo "FAIL  by hand: $got"; fail=1; }
got="$(ASKED="all" ./pick-apps.sh)";            [ "$got" = '["pawbook","electron","shoebox"]' ] && echo "ok    by hand: all" || { echo "FAIL  by hand all: $got"; fail=1; }
got="$(ASKED="nothing here" ./pick-apps.sh)";   [ "$got" = '[]' ] && echo "ok    by hand: unknown names" || { echo "FAIL  by hand unknown: $got"; fail=1; }
got="$(cd ../.. && APPS="" MESSAGES="#all" .github/demos/pick-apps.sh)"; echo "      folders with a Dockerfile here: $got"
exit $fail
