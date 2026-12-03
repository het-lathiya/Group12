# Executive summary: security and quality audit

Audit date: 3 December 2026. Code: `main` at `bda83b7`; production runs the same application code (build `46b0757`). Fixes are on branch `fix/security-headers-audit`.

## Bottom line

- **No Critical vulnerability was found.**
- The one **High** finding is fixed in code and tested, and **still live in production until the fix is deployed**: the site and API sent no browser security headers (SEC-01). Verdict for production today: **FAIL**. Once this branch is deployed and checked: **PASS WITH CONDITIONS**.
- Authentication and authorization held up under every test that could be run.
  - All 38 protected API operations refused a signed-out caller on production.
  - Forged and unsigned tokens were refused.
  - The CI suites show that one user cannot read or change another user's data.
- The AI pipeline is well contained. The model can only choose from places it was given, code recomputes every price and time, and prompt-injection cases are tested (with the MOCK provider).
- No known vulnerable runtime dependency; no secret in 653 commits of history.

## What was fixed (branch, not deployed)

| Finding | Fix |
| --- | --- |
| SEC-01 High: no security headers | API middleware and Next.js headers for both web apps: HSTS, CSP, frame denial, nosniff, Referrer-Policy, Permissions-Policy, COOP; `no-store` on API data |
| SEC-02 Low: `X-Powered-By: Next.js` | Removed |
| SEC-03 Low: `server: uvicorn` | Removed |

Verified by 13 new unit and API tests, a local production build checked in the browser, and a green E2E run (48 journeys) with the new CSP.

## What is still open

| Severity | Finding | Who |
| --- | --- | --- |
| Medium | SEC-05 No request body size limit | Team decision (new 413 error code), then API |
| Medium | SEC-06 Session token in `localStorage`; CSP allows inline scripts | Team design decision |
| Medium | SEC-15 API connects to the database as the master user, so RLS does not apply in production | AWS account owner |
| Low | SEC-07, 08, 09, 10, 12, 13, 16; CI-1–3; TP-1–2; A11Y-1 | See [SECURITY_VULNERABILITY_REPORT.md](SECURITY_VULNERABILITY_REPORT.md) |

## What this audit could not check

Signed-in testing on production (no team test account; real accounts were off limits), Supabase Auth settings, the AWS account (IAM, RDS encryption and backups, TLS policy, alarms), load capacity, a live prompt-injection red team, and a manual accessibility pass. Each needs a named person or access, listed in [SECURITY_VERIFICATION_MATRIX.md](SECURITY_VERIFICATION_MATRIX.md).

## Next three actions

1. Review, merge and deploy this branch; run the header checks on the live origins.
2. Decide SEC-05, SEC-06 and SEC-15 (fix or accept with a date).
3. AWS account owner: run the 30-minute read-only checklist in [INFRASTRUCTURE_AUDIT.md](INFRASTRUCTURE_AUDIT.md).

## Reports

[Architecture](ARCHITECTURE_AUDIT.md) · [Functionality](FUNCTIONALITY_AUDIT.md) · [API tests](API_TEST_REPORT.md) · [Auth](AUTHENTICATION_AUTHORIZATION_AUDIT.md) · [Vulnerabilities](SECURITY_VULNERABILITY_REPORT.md) · [Verification matrix](SECURITY_VERIFICATION_MATRIX.md) · [AI](AI_SECURITY_AUDIT.md) · [Database](DATABASE_AUDIT.md) · [Third parties](THIRD_PARTY_INTEGRATION_AUDIT.md) · [Performance](PERFORMANCE_AUDIT.md) · [Dependencies](DEPENDENCY_AUDIT.md) · [Infrastructure](INFRASTRUCTURE_AUDIT.md) · [CI/CD](CICD_DEPLOYMENT_AUDIT.md) · [Accessibility](ACCESSIBILITY_AUDIT.md) · [Test coverage](TEST_COVERAGE_REPORT.md) · [Remediation log](REMEDIATION_LOG.md) · [Production readiness](PRODUCTION_READINESS_REPORT.md)
