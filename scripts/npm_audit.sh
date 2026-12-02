#!/usr/bin/env bash
# npm audit --audit-level=critical for one app directory (RUN-137). A critical finding fails at once.
# Only a registry or audit-endpoint error (no vulnerability summary in the output) is retried, at most
# twice, 30 s apart; if the endpoint still errors the job fails with "npm audit service unavailable".
# Usage: scripts/npm_audit.sh <app dir>   (npm ci must have run in that directory)
set -uo pipefail

dir="${1:?usage: npm_audit.sh <app dir>}"
delay="${NPM_AUDIT_RETRY_DELAY:-30}"
cd "$dir" || exit 1
echo "npm $(npm --version) in $dir"

for attempt in 1 2 3; do
  out="$(npm audit --audit-level=critical 2>&1)"
  rc=$?
  printf '%s\n' "$out"
  [ "$rc" -eq 0 ] && exit 0
  # A vulnerability summary means npm got an answer: real findings, never retried.
  if printf '%s\n' "$out" | grep -Eq '[0-9]+ [a-z ]*vulnerabilit'; then
    echo "::error title=npm audit ($dir)::critical vulnerabilities found"
    exit "$rc"
  fi
  if ! printf '%s\n' "$out" | grep -Eqi 'audit endpoint returned an error|(4[0-9]{2}|5[0-9]{2})[^0-9].*/-/npm/v1/security/|/-/npm/v1/security/.*(4[0-9]{2}|5[0-9]{2})[^0-9]'; then
    echo "::error title=npm audit ($dir)::npm audit failed (exit $rc) without a registry error"
    exit "$rc"
  fi
  if [ "$attempt" -lt 3 ]; then
    echo "::warning title=npm audit ($dir)::audit endpoint error (attempt $attempt of 3), retrying in ${delay}s"
    sleep "$delay"
  fi
done
echo "::error title=npm audit ($dir)::npm audit service unavailable (audit endpoint still erroring after 2 retries)"
exit 1
