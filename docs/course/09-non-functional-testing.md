# Non-functional testing

RUN-122B · IMD-225 · owner: Krrish; final refresh RUN-138 (2 December 2026, `7b3658d`); retains the historical RUN-099 / IMD-221 evidence. Requirements come from
[the NFR register in specification §2.3](../spec/IMPLEMENTATION_SPEC.md),
[traceability](../spec/TRACEABILITY_MATRIX.md) and the amendments. Proposed targets are targets,
not measured outcomes. The historical reference baseline is `77e52ba`; its raw execution summaries
are in [baseline-ci-summary.txt](../test-reports/course/baseline-ci-summary.txt). The final frontend
is `apps/demo-web`; its current evidence and limits are recorded separately below.
Latest: production measurements and CI results of 3 December 2026 at `bda83b7` (first section below).

## Production checks and CI at `bda83b7` (3 December 2026)

`bda83b7` is the commit deployed to production ([Deploy production 46978361621](https://github.com/het-lathiya/Group12/actions/runs/46978361621)). The checks below were run from one client machine in India against the production web and API services (AWS ap-south-1), with `curl`, the repository's deployed smoke suite and a browser. They are single-client samples, not a load test.

### Performance: response time of the deployed services

20 sequential requests per endpoint, `curl` `time_total`:

| Endpoint | Status | p50 | p95 | Max |
| --- | --- | --- | --- | --- |
| Web `/` (landing) | 20 × 200 | 0.216 s | 0.257 s | 0.263 s |
| Web `/sign-in` | 20 × 200 | 0.213 s | 0.244 s | 0.254 s |
| API `/health` | 20 × 200 | 0.116 s | 0.236 s | 0.241 s |
| API `/health/ready` (checks the database) | 20 × 200 | 0.192 s | 0.273 s | 0.275 s |
| API `/api/v1/destinations` without a token | 20 × 401 | 0.112 s | 0.200 s | 0.201 s |

Not measured here: generation latency on production (needs a signed-in test account), and behaviour under concurrent load. The generation timings in the RUN-138 section below remain the latest.

### Security

| Check | Result |
| --- | --- |
| Deployed smoke suite (`apps/api/tests/smoke`: health, readiness, CORS for a foreign origin and for the web origin) | `5 passed in 0.79s` |
| Protected endpoint without a token | `401` with the error envelope `UNAUTHENTICATED` |
| Secret scan of the history (CI `guards`, gitleaks) | `653 commits scanned.`, `no leaks found` |
| API dependencies (CI `audit`, pip-audit) | `No known vulnerabilities found` (the venv's own installer pip: `Found 12 known vulnerabilities in 1 package`, reported separately as before) |
| Web dependencies (CI `audit`, npm audit) | demo-web `found 0 vulnerabilities`; reference web `14 moderate severity vulnerabilities`, no high or critical |
| HTTPS | Both services answer on `https://`. Plain `http://` to the web host answers `502`; it does not redirect to HTTPS |
| Security response headers | **Not sent.** Neither the web nor the API response carries `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`; the API sends `server: uvicorn`. The specification names no header list (PD-RUN-081-1, TC-352), so this is a recorded gap, not a failed requirement. See [12-not-implemented.md](12-not-implemented.md) |

### Accessibility, responsiveness and reliability

- CI at `bda83b7`: demo-web E2E with axe `9 passed (47.5s)`; reference web journeys and keyboard group passed ([07](07-gui-testing.md)).
- Production, public pages: no console errors; at 375 px no horizontal scroll; every image has `alt`; every button and link has an accessible name; one `h1`; `lang="en"` ([07](07-gui-testing.md)).
- Fallbacks: the provider timeout and quota E2E steps passed at `bda83b7` (`1 passed (8.2s)`, `1 passed (8.7s)`).
- Still not recorded: screen-reader and real-device sessions, a concurrent-load run and an uptime measurement.

## Final state (RUN-138, 2 December 2026, `7b3658d`)

Sources:

- [live-final-2026-12-01.md](../test-reports/live-final-2026-12-01.md): RUN-129 on 1 December at `accebf3`, and the RUN-132 re-check at `c9131cc`. Both were local production-like runs on real keys, single runs on one workstation, with no load.
- CI on `7b3658d`: [CI 46884091602](https://github.com/het-lathiya/Group12/actions/runs/46884091602) and [E2E 46884091633](https://github.com/het-lathiya/Group12/actions/runs/46884091633).
- Commands run in RUN-138 on the operator's machine.

Results that exist only in production or staging are **not verified in repo**.

### Performance (NFR-004, NFR-050, NFR-051)

| Measure | Observation | Run | Limit |
| --- | --- | --- | --- |
| Gemini plan latency (`gemini-3.5-flash-lite`, prompt v5) | n = 7: 5.3, 7.4, 10.0, 12.8, 14.1, 16.2 and 23.8 s; p50 12.8 s, max 23.8 s | RUN-129 H | Within the proposed 90 s p95 of NFR-004 for these 7 runs. Seven local runs are not a staging percentile |
| Groq plan | 8.3 s | RUN-129 H | One run |
| Rule-based plan | 1.8 s (RUN-129); 1.0 s for 2 days and 1.7 s for 3 days (RUN-132) | RUN-129, RUN-132 | Single runs |
| Gemini v5 after the fixes | 8.1 s, Pushkar, 2 days | RUN-132 | One run |
| Live import | Pushkar 71 s to `completed`, with one Overpass 502 retried; Mandawa 111 s to `insufficient_data`, with 3 Overpass 502s retried | RUN-129 H | Below the proposed 120 s of NFR-051, but NFR-051 asks for a staging p95, which is not recorded |
| UI journey | Itinerary opened 7.2 s after "Create & generate"; the generation took 5.3 s | RUN-129 G | One run |
| Routing | 31 ORS routes, 65 cache hits, no ORS 429 or 5xx | RUN-129 E | 22 ORS 404s were on synthetic Sampleton coordinates and cached as estimates |

### Accessibility and responsiveness (NFR-025, NFR-026)

- **CI on `7b3658d`:** the demo-web E2E job reports `6 passed (32.2s)`. Every test fails on a serious or critical axe finding. The scans cover landing, sign-up, dashboard, new trip, itinerary (curated and live) and explore, which carries the RUN-136 fixes `cad31bb` and `7b3658d`. Details are in [07](07-gui-testing.md#final-state-run-138-2-december-2026-7b3658d).
- **RUN-129:** 0 serious or critical findings on 10 of 11 pages. Sign-up had 1, fixed by D-F6 and 0 in RUN-132.
- **Keyboard (RUN-129):** 25 and 30 tab stops on new trip and itinerary, all labelled, all with visible focus.
- **375 px (RUN-129):** no horizontal scroll.
- **Not recorded:** screen-reader and real-device sessions (IMP-703).

### Security (NFR-011, NFR-012, NFR-016, NFR-017, NFR-018)

| Check | Result | Evidence |
| --- | --- | --- |
| Authorization | User B reading or changing user A's trip, itinerary, item, costs or delete: 404 every time. CI authz suite: `91 passed, 14 skipped, 1 warning in 56.17s` (14 skips are cut extensions) | RUN-129 F; CI job `api` |
| Rate limit | 70 requests to `GET /places`: 57 × 200, then 13 × 429 `RATE_LIMITED` with `Retry-After: 38`. The next generation from the same address also got 429; a retry 45 s later succeeded | RUN-129 F |
| Prompt injection | "Ignore all previous instructions… Free Flight Booking, INJECTED…" in trip notes: a valid `model` plan with 0 errors; the zero UUID absent; "INJECTED" and "booking" in 0 notes | RUN-129 F; `tests/api/test_injection.py` |
| Unauthenticated access | `GET /me` without a token: 401 `UNAUTHENTICATED`; signed-out `/dashboard/` redirects to `/sign-in/` | RUN-129 A |
| Dependency audit, CI | `pip-audit`: `No known vulnerabilities found`. `npm ci --prefix apps/demo-web`: `found 0 vulnerabilities`. `scripts/npm_audit.sh apps/web`: `found 0 vulnerabilities` | CI job `audit` on `7b3658d` |
| Dependency audit, local (RUN-138, 2 December 2026 16:43 UTC) | `npm audit --prefix apps/demo-web`: `found 0 vulnerabilities`. `npm audit --prefix apps/web`: `14 moderate severity vulnerabilities`, 0 high and 0 critical. They come through the dev tools `@stryker-mutator/core`, `@stryker-mutator/vitest-runner` and `shadcn`; the CI gate is `--audit-level=critical` | Commands in the RUN-138 part record. CI ran about four hours earlier with the same lockfile, so the difference can only come from the audit service's advisory data at the two times. The final frontend (demo-web) has 0 in both |
| Secrets | CI `guards` job (gitleaks) success on `7b3658d` | CI 46884091602 |
| Deployed headers, CORS, TLS, ECR scan | **not verified in repo** | [gates.md](../progress/gates.md) SG-7 criteria 18 and 24 |

### Reliability (NFR-006 to NFR-008, NFR-010)

- The rule-based plan fills every day after D-F2 (RUN-132).
- The chain ends in a labelled rule-based plan when Groq fails the schema (RUN-132).
- Overpass 502s were retried and the imports completed (RUN-129).

The Gemini fallback model and the Overpass backup endpoint were not exercised in a recorded run. Uptime, concurrent load and backup or restore are **not verified in repo**.

The sections below are the RUN-122B and RUN-099 records, kept as history. In the RUN-122B table, the coverage figure `4.74%` is the old RUN-122B baseline; the current demo-web coverage is 75.60% lines and 70.39% branches ([05](05-unit-testing.md#final-measurement-run-138-2-december-2026-7b3658d)).

## Final frontend: accessibility, reliability and security

[The GUI report](07-gui-testing.md) records the final frontend's files, scanned page states and
manual checklist. The demo-web jobs in
[E2E 46416770340](https://github.com/het-lathiya/Group12/actions/runs/46416770340/job/141841366399)
and [E2E 46422938449](https://github.com/het-lathiya/Group12/actions/runs/46422938449/job/141862490453)
report `5 passed (23.1s)` and `5 passed (26.2s)`. These are CI-local MOCK/FAKE runs with any-city ON;
their staging jobs were skipped. Timestamped results and source revisions are in
[final-frontend-ci-summary.txt](../test-reports/course/final-frontend-ci-summary.txt).

| Area | Current executable evidence | Result and limit |
| --- | --- | --- |
| Accessibility: NFR-025–026 | `apps/demo-web/e2e/{smoke,any-city}.spec.ts` and `fixtures.ts::expectNoSeriousA11y`; the linked demo-web jobs | Serious/critical axe findings fail, with layout/contrast rules enabled. Landing, dashboard, curated/live trip selection and curated/live itineraries pass at the scanned states. Other screens, minor/moderate findings, keyboard-only completion, screen readers, zoom and actual devices remain outside this automated evidence |
| Route-cache reliability: NFR-006–008, NFR-038 | [RouteCacheRepository.upsert](../../apps/api/app/routing/cache.py), [test_a_deadlocked_cache_write_is_skipped_and_other_errors_raise](../../apps/api/tests/api/test_route_cache.py); [reference API CI](https://github.com/het-lathiya/Group12/actions/runs/46420054968/job/141852592997) | The best-effort cache write runs inside a savepoint; SQLSTATE `40P01` skips the losing cache write while the generation/session can continue. Other database errors still raise. The API suite reports `699 passed, 1 warning in 443.17s (0:07:23)`. This is regression coverage, not a measured production deadlock or uptime rate |
| Provider-chain reliability: NFR-006–008, NFR-010 | [Provider-chain tests](../../apps/api/tests/unit/generation/test_provider_chain.py), [recorded Groq contract](../../apps/api/tests/contract/test_groq_recorded_live.py); [unit/contract CI](https://github.com/het-lathiya/Group12/actions/runs/46420054968/job/141852593285) | Gemini primary → Gemini fallback → optional Groq → labelled rule-based plan. Offline tests cover provider/model recording, disabled Groq, failures and the shared repair limit. Unit: `2046 passed, 1 warning in 21.22s`; contract: `126 passed, 2 deselected, 1 warning in 20.40s`. The final frontend's smoke uses MOCK, so it does not prove real-provider failover |
| Dependency/transport security: NFR-013, NFR-015, NFR-018 | Installed package/version and source inspection, local `npm audit --json`; [frontend-nfr-checks.txt](../test-reports/course/frontend-nfr-checks.txt) | Next.js and its lint configuration are pinned to patched `16.4.5`, replacing `16.0.0` in `e255a52`. The local audit has no `next` advisory, but reports `2` low findings affecting `@supabase/auth-js` and `@supabase/supabase-js`; its exit is `1`. A pinned version or successful CI is not a clean dependency/deployment security claim |
| Host/key handling: NFR-013, NFR-016 | `lib/api.ts`, `next.config.ts`, tracked-env inspection; [guards CI](https://github.com/het-lathiya/Group12/actions/runs/46420054968/job/141852593097) | API/auth deployment hosts come from environment values: browser API base defaults to same-origin `/api/v1`, auth URL/public key use `NEXT_PUBLIC_*`, server rewrites use `API_ORIGIN` with a localhost development fallback. No staging/production backend host is hard-coded in those assignments. The only tracked demo-web env file is `.env.example`. The cited historical full-history scan reports `570 commits scanned.` and `no leaks found`; this PR's guards separately scan new commits |
| Reproducibility/coverage: NFR-029–034 | [Unit coverage](05-unit-testing.md), [lint/build evidence](../test-reports/course/lint-demo-web.txt) | Lint reports `0 problems (0 errors, 0 warnings)`; TypeScript, unit tests and production build pass locally. Final frontend coverage is `4.74%` lines and `3.26%` branches; pages/components remain untested at unit level. Reference `apps/web` coverage cannot substitute for it |

The contrast token changes were already made in RUN-120B, rather than by this documentation run.
`git show 1319aae -- apps/demo-web/app/globals.css` and the current source checks establish:

| Token | Previous value | Current value |
| --- | --- | --- |
| `--color-muted` | `#64748b` | `#57637a` |
| `--color-coral` | `#ff5a36` | `#c93816` |
| `--color-mint` | `#059669` | `#047857` |

These darker text/button/badge tokens are exercised by the linked browser axe assertions. Source
tokens alone do not measure contrast for every rendered combination or state.

**Groq note.** The [Groq record](../progress/parts/IMD-223-groq-contract.md) distinguishes actual
sanitised SAMPLE captures from offline replay. The recovery contract combines captures with a
scripted rate-limit response; the final wire inlining is verified offline. Neither those fixtures
nor the final frontend's MOCK E2E results establish a natural Gemini outage followed by successful
Groq recovery on the deployed candidate. No live provider call was made by RUN-122B.

Hosted headers/CORS/TLS, real-provider recovery, concurrent load, backup/restore, page timing and
manual device/accessibility checks were not run by RUN-122B. Kirtan's deployment is separate;
this documentation does not promote its pending checks to passes.

## Historical reference evidence and limits

| Area / NFR IDs | Executable evidence | Result and its limit | Remaining deployment work |
| --- | --- | --- | --- |
| Performance/latency: NFR-001–005; TC-328–330, TC-391 | `tests/api/test_edit_performance.py::test_tc_330_edit_performance_on_a_ten_day_plan`; [cost/latency report](../test-reports/cost-latency-report.md); [baseline API job](https://github.com/het-lathiya/Group12/actions/runs/45678355628/job/139431892524) | API suite: `688 passed, 1 warning in 244.65s (0:04:04)`. Successful TC-330 stdout was captured by pytest; no p50/p95 line is available in the downloaded log. Its loose runner assertion does not establish the proposed staging target. Provider-call timing in the historical report excludes the rest of the product pipeline | **not run — pending staging window 1 Dec**: mobile page timing, warm non-model API latency, end-to-end generation, edit percentiles with `-s`, cold-start rehearsal. No new numeric latency claim |
| Abuse limits and cost caps: NFR-017, NFR-037–038; TC-171, TC-294, TC-310, TC-340–341, TC-353 | `tests/unit/core/test_rate_limit.py`, `tests/api/test_generation_failures.py`, `tests/api/test_route_cache.py`, `tests/unit/ai/test_retry.py`; [CI unit/API jobs](https://github.com/het-lathiya/Group12/actions/runs/45678355628) | Offline tests exercise rate-limit responses/retry hints, generation caps, bounded retry, route cache and quota handling. Unit suite: `1879 passed, 1 warning in 15.74s`; authorization suite: `91 passed, 14 skipped, 1 warning in 48.61s` | **pending staging window 1 Dec**: effective shared limits, deployed cap values, actual provider spending control/cache accounting; source defaults are not deployment evidence |
| Authentication/authorization: NFR-011–012, NFR-014; TC-344–350, TC-375 | `tests/authz/test_route_inventory.py`, `test_ownership.py`, `test_rls.py`; `e2e/ownership.spec.ts`; [CI API](https://github.com/het-lathiya/Group12/actions/runs/45678355628/job/139431892524), [E2E](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | `91 passed, 14 skipped, 1 warning in 48.61s`; regression `12 passed (24.4s)` with `9 skipped`. The skipped cases belong to cut extensions. Route-inventory checks prevent an owned route silently missing its authorization case | **pending staging window 1 Dec**: deployed issuer/JWKS settings and another-user direct URLs with synthetic staging users |
| Secrets/privacy and injection: NFR-013, NFR-016, NFR-020–024; TC-025, TC-028, TC-349, TC-354, TC-357–358 | `tests/api/test_injection.py`, `tests/unit/validation/test_injection_cases.py`, `tests/unit/core/test_logging.py`, `test_logging_live_query.py`; [guards](https://github.com/het-lathiya/Group12/actions/runs/45678355628/job/139431893199); [security report](../test-reports/security-sprint7.md) | Downloaded guards lines: `496 commits scanned.`; `no leaks found`. API/unit suite evidence above includes injection/redaction cases. That scan applies to the baseline branch history; it is not proof about deployed logs, bundles or future commits | **pending staging window 1 Dec**: real environment logs/bundle review, privacy notice and retention/deletion rehearsal; never put raw secrets or personal data into the evidence |
| Transport/dependency security: NFR-015, NFR-018; TC-351–352, TC-356, TC-433–436 | `tests/authz/test_security_headers.py`; [audit](https://github.com/het-lathiya/Group12/actions/runs/45678355628/job/139431892917), [security report](../test-reports/security-sprint7.md) | Baseline project dependency audit: `No known vulnerabilities found` (API); `11 moderate severity vulnerabilities` (web, critical-finding gate passed). Installer-only report: `Found 12 known vulnerabilities in 1 package`, reported separately and non-blocking. Audit success is not “no vulnerabilities anywhere” | **pending staging window 1 Dec**: HTTPS, observed headers/CORS, VPC/TLS, SSM-only secrets, OIDC trust and ECR image scan. This baseline audit predates the new mutation-tool dependencies; current PR audit is the relevant check for those |
| Accessibility/responsiveness: NFR-025–026; TC-373–374, TC-382–383 | Browser axe helpers and `journey`, `keyboard`, `smoke`, `map` specs; [GUI report](07-gui-testing.md), [E2E](https://github.com/het-lathiya/Group12/actions/runs/45678353192), [accessibility report](../test-reports/accessibility-sprint7.md) | Journey `4 passed (42.0s)`; map `8 passed (21.3s)`; regression `12 passed (24.4s)`, `9 skipped`. Browser axe logs attach findings; helpers differ in whether serious findings fail. jsdom disables layout contrast and cannot replace the browser | **pending staging window 1 Dec**: actual devices, screen-reader/keyboard/zoom sessions, manual focus/contrast and responsive inspection; no complete accessibility-compliance claim |
| Reliability/fallback: NFR-006–008, NFR-010; TC-018, TC-308, TC-312, TC-317, TC-371 | `tests/unit/generation/test_fallback_planner.py`, `tests/api/test_commit_before_response.py`, `test_generation_failures.py`, `tests/unit/routing/test_routing_service.py`; [E2E provider steps](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | Timeout `1 passed (6.7s)` / `1 skipped`; quota `1 passed (7.6s)` / `1 skipped`. Timeout uses a labelled rule-based plan; quota exposes the explicit rule-based option. The old plan/version and edits remain usable in MOCK. Map failure retains list access | **pending staging window 1 Dec**: live failure recovery, restarts/concurrent load, deployed transactional behavior, backup/export/restore rehearsal (NFR-009). No uptime/fallback-rate percentage was measured |
| Maintainability/reproducibility: NFR-029–034, NFR-041–043; TC-002, TC-333–338, TC-391 | Required CI, migration round trip, contract/ownership checks; [coverage](05-unit-testing.md), [mutation experiments](08-mutation-testing.md) | Contract suite: `99 passed, 2 deselected, 1 warning in 20.52s`; optional coverage adds line/branch artifacts without changing required checks. Coverage/mutation are bounded measurements and cannot prove correctness | Clean-account setup trial and remaining [gate items](../progress/gates.md) are **pending staging window 1 Dec** where they need deployment/account access |

## Live local observations (RUN-104, RUN-107)

These numbers come from two single runs on one workstation, with real providers and no load ([RUN-104](../test-reports/live-local-2026-11-28.md), [RUN-107](../test-reports/live-local-2026-11-28b.md)). They are observations, not percentiles, and they do not replace the staging measurements above.

| Quality | Observation | Limit |
| --- | --- | --- |
| Latency: live import (search to final state) | RUN-104: 44.6 s to 53.2 s for three cities. RUN-107: 48.9 s (Pushkar), 139.3 s (Jaipur), 157.8 s (Kyoto) | RUN-107 includes waiting for embeddings before `completed` (D7 fix), so the two runs measure different end points |
| Latency: generation (`latency_ms`) | RUN-104: 8,599 to 18,289 ms. RUN-107: 7,582 to 11,957 ms | Jaipur fell from 16.7 s to 12.0 s once ORS answered on the new host (D5) instead of 410 |
| Reliability: external providers | Overpass failed 4 of the 11 city imports: 2 of 6 in RUN-104 (refused queries, D4) and 2 of 5 in RUN-107 (502 "at capacity", N1). RUN-107 also had an outage of about 75 minutes before the run | Not in our control. The bounded retry for N1 has been merged and not yet observed live |
| Quota behaviour | Kyoto's re-embedding stopped at 320 of 399 chunks on the daily embedding quota. Retrieval fell back to `lexical_fallback`, and the plan still generated | The re-embed loop kept calling after the quota ran out (N3, since merged). Not re-run live |
| Grounding quality | Place citations: 6 (Jaipur) and 3 (Pushkar). Guide citations: 0 | N4, cause open |

## Reading the evidence correctly

Downloaded logs are baseline evidence and are labelled with their run/commit. They were not rerun
locally. The current optional coverage run is separately linked in the unit report, and mutation
experiments report local commands/output separately. Existing [gate records](../progress/gates.md)
remain provisional: no deployment or release criterion is promoted by these documents.

A manual NFR run must record candidate SHA, environment, provider/scenario, tester, timestamp,
command, sample/workload and raw output. Percentiles require recorded observations and a stated
calculation; full-suite wall time is not request latency. A successful fake-provider run cannot
verify a real provider's availability, price, latency or rate limits.

Local `make check` and full E2E: **not run — operator fast mode; CI covers**.
Staging/live/load/device/security infrastructure work: **not run — pending staging window 1 Dec**.
