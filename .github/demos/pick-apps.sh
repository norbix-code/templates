#!/usr/bin/env bash
# Which live demos does this push redeploy? Prints a JSON list of app names.
#
# A commit message picks them with tags:
#   #pawbook            redeploy pawbook.norbix.io
#   #pawbook #electron  two apps
#   #all                every app
#   (no tag)            a regular commit: nothing is redeployed
#
# A tag counts only at the start of the message or after a space, and only for
# a folder that has a Dockerfile, so "issue #12" or "devops#384" pick nothing.
#
# Reads (environment):
#   MESSAGES  the commit messages of the push, or
#   ASKED     app names separated by spaces, or "all" (a run started by hand)
#   APPS      the known apps (default: every top folder with a Dockerfile)
set -euo pipefail

if [ -z "${APPS:-}" ]; then
  APPS="$(for file in */Dockerfile; do [ -f "$file" ] && printf '%s ' "${file%/Dockerfile}"; done)"
fi

if [ -n "${ASKED:-}" ]; then
  # shellcheck disable=SC2086
  MESSAGES="$(printf ' #%s' $ASKED)"
fi

# The tags of the messages, lower case, one per line.
tags="$(printf '%s\n' "${MESSAGES:-}" | tr '[:upper:]' '[:lower:]' \
  | grep -oE '(^|[[:space:]])#[a-z0-9][a-z0-9-]*' | sed -E 's/^[[:space:]]*#//' | sort -u || true)"

picked=""
for app in $APPS; do
  if grep -qxE "all|$app" <<<"$tags"; then picked="$picked\"$app\","; fi
done
printf '[%s]\n' "${picked%,}"
