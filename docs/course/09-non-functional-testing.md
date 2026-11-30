# Non-functional testing

RUN-122B · IMD-225 · owner: Krrish; retains the historical RUN-099 / IMD-221 evidence. Requirements come from
[the NFR register in specification §2.3](../spec/IMPLEMENTATION_SPEC.md),
[traceability](../spec/TRACEABILITY_MATRIX.md) and the amendments. Proposed targets are targets,
not measured outcomes. The historical reference baseline is `77e52ba`; its raw execution summaries
are in [baseline-ci-summary.txt](../test-reports/course/baseline-ci-summary.txt). The final frontend
is `apps/demo-web`; its current evidence and limits are recorded separately below.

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
