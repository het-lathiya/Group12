# Test coverage report

Audit date: 3 December 2026. Sources: the coverage measured at `7b3658d` (recorded in `docs/course/05-unit-testing.md`), the CI run on `main`, and the tests added and run on this branch. No coverage was re-measured in this audit (the API venv's Python is blocked by the audit machine's application control policy; CI is the reference).

## Coverage at `7b3658d` (same application code as production)

| Area | Lines | Branches |
| --- | --- | --- |
| API (`app/`, unit + contract + API + authz suites) | 93.60% (10189/10886) | 83.99% (1873/2230) |
| Deployed web `apps/demo-web` (Vitest) | 75.60% (1181/1562) | 70.39% (1479/2101) |

## Suites and results

| Suite | Tests | Result (last run) | Mocked? |
| --- | --- | --- | --- |
| API unit (`make test-unit`) | 2153 | passed (CI on `main`) | Providers MOCK |
| API contract (`make test-contract`) | 126 | passed, 2 live cases deselected | Recorded responses |
| API integration (`make test-api`) | 711 | passed | Real PostgreSQL 16 + pgvector; MOCK provider |
| Authorization (`make test-authz`) | 91 | passed, 14 skipped (cut extensions) | Real PostgreSQL |
| Reference web unit (`make test-web`) | 376 | passed | API mocked |
| Demo-web unit | 235 at `7b3658d`; 277 in a local full run on this branch | `276 passed, 1 failed`: the failure is `landing-cards` "shows Dashboard and the account menu when signed in", which passed when its file was re-run alone (13/13) and is unrelated to the headers; the 5 new header tests passed | API mocked |
| E2E (Playwright) | 48 across jobs | passed on this branch (run 47062092186) | Local Supabase stack, MOCK provider, FAKE live data |
| Live provider checks | — | Not run (cost; only with a key) | Real APIs |

## Security tests

| Area | Tests | Notes |
| --- | --- | --- |
| Route inventory (every route needs a token) | `tests/authz/test_route_inventory.py` | Fails if a new route escapes auth |
| Ownership (IDOR) | `tests/authz/test_ownership.py` TC-063, 064, 346, 348 | Two users against every owned route |
| RLS policies | `tests/authz/test_rls.py` | Policies as written; see SEC-15 for production |
| Token verification | `tests/unit/auth/test_tokens.py` | Signature, algorithm, `exp`, `iss`, `aud` |
| Prompt injection | `tests/fixtures/injection_corpus.json` + 3 test files | MOCK only |
| Security headers | `tests/authz/test_security_headers.py` (9, 4 new) | New on this branch |
| Web security headers | `apps/demo-web/tests/unit/security-headers.test.ts` (5), `apps/web/tests/unit/lib/security-headers.test.ts` (4) | New on this branch |
| Redirect sanitiser | `apps/web/tests/unit/auth/redirect.test.ts` | Backslash and protocol-relative cases |

## Gaps

| Gap | Risk | Recommendation |
| --- | --- | --- |
| No signed-in test against the deployed system | Deployment-only faults (CSP, env values) found by users | A smoke journey with a team test account after each production deploy |
| demo-web pages without a unit test (for example `explore/page.tsx` at 57.89% lines) | Regressions in the deployed UI | Page tests for the lowest-covered routes |
| No test of a body size limit | Matches SEC-05 | Add with the fix |
| Flaky `landing-cards` case | Noise that hides real failures | Find the timing dependency and fix it |
| No mutation-test run in this audit | Weak assertions go unseen | `apps/web` has Stryker configured; run it on the domain-heavy modules |
