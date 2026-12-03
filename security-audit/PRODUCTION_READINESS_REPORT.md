# Production readiness report

Audit date: 3 December 2026.

## Verdict

| What | Verdict |
| --- | --- |
| **Production as deployed today** (`46b0757`) | **FAIL**: High finding SEC-01 (no security headers) is live. |
| **This branch once deployed and verified** | **PASS WITH CONDITIONS** (conditions below). |
| Signed-in behaviour on production, AWS account settings, Supabase Auth settings, load capacity | **NOT VERIFIED** |

The rule for this report is that it cannot pass while a Critical or High issue is unresolved. There are no Critical findings. The only High finding is fixed in code and covered by tests and a green E2E run, but it is not resolved for users until the fix is deployed and checked on the live origins.

This is not a statement that the application is completely secure. See the "not verified" list.

## Conditions for PASS WITH CONDITIONS

1. Deploy this branch (after review) and confirm the headers on both origins with the `curl -sI` checks; confirm no CSP violation while signed in (dashboard, trip, map, generation).
2. Record a team decision on each open Medium finding: fix or accept with a date.
   - SEC-05: body size limit (needs a 413 error code decision).
   - SEC-06: session token in `localStorage` with CSP `'unsafe-inline'`.
   - SEC-15: API connects as the database master user.
3. The AWS account owner runs the read-only checklist in [INFRASTRUCTURE_AUDIT.md](INFRASTRUCTURE_AUDIT.md) (RDS encryption and backups, IAM roles, TLS policy, log retention, image scanning) and records the results.

## Readiness by area

| Area | Status | Report |
| --- | --- | --- |
| Architecture | Ready | [ARCHITECTURE_AUDIT.md](ARCHITECTURE_AUDIT.md) |
| Functionality | Ready in CI; not verified on production signed in | [FUNCTIONALITY_AUDIT.md](FUNCTIONALITY_AUDIT.md) |
| API | Ready; body limit open (Medium) | [API_TEST_REPORT.md](API_TEST_REPORT.md) |
| Authentication and authorization | Ready in code and CI; Supabase settings not verified | [AUTHENTICATION_AUTHORIZATION_AUDIT.md](AUTHENTICATION_AUTHORIZATION_AUDIT.md) |
| Security findings | 0 Critical; 1 High fixed, not deployed; 3 Medium open | [SECURITY_VULNERABILITY_REPORT.md](SECURITY_VULNERABILITY_REPORT.md) |
| Standards matrix | Rows with procedure, evidence and result | [SECURITY_VERIFICATION_MATRIX.md](SECURITY_VERIFICATION_MATRIX.md) |
| AI security | Ready (MOCK evidence); live red team recommended | [AI_SECURITY_AUDIT.md](AI_SECURITY_AUDIT.md) |
| Database | Ready in schema; least privilege open (SEC-15); backups not verified | [DATABASE_AUDIT.md](DATABASE_AUDIT.md) |
| Third-party integrations | Ready | [THIRD_PARTY_INTEGRATION_AUDIT.md](THIRD_PARTY_INTEGRATION_AUDIT.md) |
| Performance | Not verified (no load test) | [PERFORMANCE_AUDIT.md](PERFORMANCE_AUDIT.md) |
| Dependencies | Ready (0 runtime advisories) | [DEPENDENCY_AUDIT.md](DEPENDENCY_AUDIT.md) |
| Infrastructure | Partly verified (scripts only) | [INFRASTRUCTURE_AUDIT.md](INFRASTRUCTURE_AUDIT.md) |
| CI/CD | Ready; SHA pinning open | [CICD_DEPLOYMENT_AUDIT.md](CICD_DEPLOYMENT_AUDIT.md) |
| Accessibility | Automated checks pass; manual audit not done | [ACCESSIBILITY_AUDIT.md](ACCESSIBILITY_AUDIT.md) |
| Tests | API 93.6% lines; demo-web 75.6% lines | [TEST_COVERAGE_REPORT.md](TEST_COVERAGE_REPORT.md) |

## Not verified (needs people or access this audit did not have)

- Signed-in journeys and IDOR retest on production: team test accounts.
- Manual penetration test of sign-in, reset and OAuth: a security tester.
- Supabase Auth policies: Supabase project owner.
- AWS account: IAM, RDS, TLS policy, ECR scans, alarms: AWS account owner.
- Load and soak testing: a staging copy (never production).
- Live prompt-injection red team: provider budget.
- Screen reader and keyboard-only accessibility pass: a manual tester.
