# Unit testing and white-box testing

RUN-099 · IMD-221 · owner: Junaid. Evidence baseline: `77e52ba`; coverage baseline:
`b3248cf` (the same application source, with the optional coverage workflow).
**Latest: re-measured on 3 December 2026 at `bda83b7`**, the commit deployed to production (first section below). The RUN-138 measurement at `7b3658d` follows it.

## Re-measurement at `bda83b7` (3 December 2026)

The API figures come from the repository's own coverage workflow, dispatched on `main` at `bda83b7`: [Course reports run 47054967151](https://github.com/het-lathiya/Group12/actions/runs/47054967151), conclusion `success`, jobs `course-coverage-api` and `course-coverage-web` (Linux, a `pgvector/pgvector:pg16` service database, migrated up, down and up again). The demo-web figures were measured locally (Windows 11, Node, `npx vitest run --coverage` in `apps/demo-web`, its own `vitest.config.mts`). No threshold, exclusion or test was changed.

```text
# course-coverage-api (pytest-summary.txt)
711 passed, 1 warning in 498.80s (0:08:18)
91 passed, 14 skipped, 1 warning in 66.28s (0:01:06)
2151 passed, 2 deselected, 1 warning in 54.60s
126 passed, 2 deselected, 1 warning in 34.71s
API_TOTAL lines=10194/10886 (93.64%); branches=1874/2230 (84.04%)
# course-coverage-web (apps/web, vitest-summary.txt and coverage-summary.json)
 Test Files  51 passed (51)
lines 88.62%  branches 84.59%  functions 85.02%  statements 88.13%
# apps/demo-web, local
Statements   : 76.18% ( 1657/2175 )
Branches     : 73.52% ( 1586/2157 )
Functions    : 77.2% ( 542/702 )
Lines        : 79.62% ( 1286/1615 )
```

CI at `bda83b7` ([CI 46970724640](https://github.com/het-lathiya/Group12/actions/runs/46970724640)) ran the same suites without coverage: unit `2153 passed, 1 warning in 25.83s`, contract `126 passed, 2 deselected, 1 warning in 21.00s`, api `711 passed, 1 warning in 432.59s (0:07:12)`, authz `91 passed, 14 skipped, 1 warning in 48.82s`, demo-web `Test Files  17 passed (17)` and `Tests  270 passed (270)`.

| Scope | Lines covered/total (%) | Branches covered/total (%) | Change since `7b3658d` |
| --- | --- | --- | --- |
| **API total** (`apps/api/app`) | 10194/10886 (93.64%) | 1874/2230 (84.04%) | +5 lines, +1 branch |
| app/ai | 1140/1163 (98.02%) | 319/336 (94.94%) | none |
| app/generation | 1325/1379 (96.08%) | 230/278 (82.73%) | none |
| app/itinerary | 970/1115 (87.00%) | 147/226 (65.04%) | none |
| app/livedata | 1194/1224 (97.55%) | 300/322 (93.17%) | none |
| app/places | 1504/1685 (89.26%) | 263/344 (76.45%) | none |
| app/rag | 806/841 (95.84%) | 185/198 (93.43%) | none |
| app/routing | 181/181 (100.00%) | 18/18 (100.00%) | none |
| app/trips | 534/590 (90.51%) | 58/98 (59.18%) | none |
| app/validation | 419/427 (98.13%) | 117/124 (94.35%) | none |
| **Reference web total** (`apps/web`) | 88.62% | 84.59% | – |
| **Final frontend total** (`apps/demo-web`) | 1286/1615 (79.62%) | 1586/2157 (73.52%) | from 75.60% / 70.39% |

**Against the 100% course target: not met.** The API leaves 692 lines and 356 branches unexecuted, with the same largest gaps as in the table under the RUN-138 section (`app/evaluation/run.py` 72 lines, `app/itinerary/edits.py` 67, `app/trips/service.py` 50, `app/places/live_service.py` 44, `app/itinerary/service.py` 40). The final frontend is furthest from the target, mostly in `app/` page code. The gap is recorded in [12-not-implemented.md](12-not-implemented.md).

**Local Windows runs.** The same API unit and contract suites run on a Windows 11 machine give `56 failed, 2095 passed` and `8 failed, 118 passed`; two reference-web tests (`Regeneration.test.tsx`) time out at the 5-second default and pass with `--testTimeout=30000`. These failures are platform-specific (path, hashing and timing). The Linux CI runs above, where every case passes, are the reference.

## Final measurement (RUN-138, 2 December 2026, `7b3658d`)

Re-measured in RUN-138 on the operator's machine (macOS, Python 3.12, Node 22.23.4) at commit `7b3658d`, on 2 December 2026. The commands are the repository's own ones: the API commands mirror `.github/workflows/course-reports.yml`, and demo-web uses its `vitest.config.mts` coverage settings. The database was a throwaway `pgvector/pgvector:pg16` container with the test auth stub, migrated to `0010`. No threshold, exclusion or test was changed.

```sh
# API: four pytest processes appended into one coverage data file
cd apps/api
for suite in api authz unit contract; do
  .venv/bin/pytest "tests/$suite" -m "not live" --cov=app --cov-branch --cov-append --cov-report=json:<out>/coverage.json
done
# Final frontend
cd apps/demo-web && NO_COLOR=1 npx vitest run --coverage
```

Exact result lines:

```text
711 passed, 1 warning in 440.99s (0:07:20)
91 passed, 14 skipped, 1 warning in 54.19s
2151 passed, 2 deselected, 1 warning in 31.57s
126 passed, 2 deselected, 1 warning in 26.89s
API_TOTAL lines=10189/10886 (93.60%); branches=1873/2230 (83.99%)
 Test Files  14 passed (14)
      Tests  235 passed (235)
Statements   : 71.52% ( 1502/2100 )
Branches     : 70.39% ( 1479/2101 )
Functions    : 73.11% ( 503/688 )
Lines        : 75.6% ( 1181/1562 )
```

The API line is computed from `coverage.json` totals (`covered_lines/num_statements`, `covered_branches/num_branches`), as in the baseline below. The 14 authorization skips are cut extensions. The 2 deselected cases are `live` provider tests.

| Scope | Lines covered/total (%) | Branches covered/total (%) |
| --- | --- | --- |
| **API total** (`apps/api/app`) | 10189/10886 (93.60%) | 1873/2230 (83.99%) |
| app/ai | 1140/1163 (98.02%) | 319/336 (94.94%) |
| app/generation | 1325/1379 (96.08%) | 230/278 (82.73%) |
| app/itinerary | 970/1115 (87.00%) | 147/226 (65.04%) |
| app/livedata | 1194/1224 (97.55%) | 300/322 (93.17%) |
| app/places | 1504/1685 (89.26%) | 263/344 (76.45%) |
| app/rag | 806/841 (95.84%) | 185/198 (93.43%) |
| app/routing | 181/181 (100.00%) | 18/18 (100.00%) |
| app/trips | 534/590 (90.51%) | 58/98 (59.18%) |
| app/validation | 419/427 (98.13%) | 117/124 (94.35%) |
| other API packages (`app`, auth, budget, core, db, evaluation, schemas) | 2116/2281 (92.77%) | 236/286 (82.52%) |
| **Final frontend total** (`apps/demo-web` app, components, lib) | 1181/1562 (75.60%) | 1479/2101 (70.39%) |
| `app/` | 569/913 (62.32%) | 878/1410 (62.27%) |
| `components/` | 388/423 (91.73%) | 408/478 (85.36%) |
| `lib/` | 224/226 (99.12%) | 193/213 (90.61%) |

**Against the 100% course target.** Neither app reaches 100%.

API gap: 697 lines and 357 branches are not executed. The largest gaps are:

| File | Lines not executed | Why |
| --- | --- | --- |
| `app/evaluation/run.py` | 72 | Command-line harness paths |
| `app/itinerary/edits.py` | 67 | Error branches |
| `app/trips/service.py` | 50 | Error branches |
| `app/places/live_service.py` | 44 | Error branches |
| `app/itinerary/service.py` | 40 | Error branches |
| `app/places/import_pipeline.py` | 37 | Seed command paths |
| `app/places/photos.py` | 36 | The backfill command-line `main` of IMD-230, which no test runs |
| `app/itinerary/versions.py` | 34 | Error branches |
| `app/generation/service.py` | 26 | Error branches |
| `app/db/reset.py` | 22 | Local reset command |

Frontend gap: 381 lines and 622 branches.

- Three pages have no unit test at all: `profile/page.tsx`, `generate/page.tsx` and `versions/page.tsx` (0 of 75, 91 and 40 lines). They are reached only by the Playwright journeys, which do not count towards these numbers.
- `explore/page.tsx` is at 57.89% lines.
- Route layouts and wrappers are not executed.

Why the gap remains: at `7b3658d` no unit test file renders these pages or calls these command-line paths. The tests added last cover the Must gaps (`76205e4`) and the photos (`ecfecca`, `f906679`). Error branches need a failing database or provider at the exact step, and the suites do not yet build those cases. No record in the repository plans the remaining tests. 100% is a course target, not a recorded result.

Compared with the earlier measurements:

- API lines are 93.60%, against 93.71% at `b3248cf`. The covered count grew from 9212 to 10189, but the total grew faster: live data, photos and the provider chain added code.
- demo-web lines rose from 65.33% (RUN-124, `d8673d4`) to 75.60%, and branches from 57.10% to 70.39%.
- The `apps/web` numbers below are kept as the **reference app** measurement; they are not re-measured here.

CI at `7b3658d` ran the same suites without coverage, with these lines:

- unit: `2153 passed, 1 warning in 23.90s`
- contract: `126 passed, 2 deselected, 1 warning in 21.53s`
- api: `711 passed, 1 warning in 470.32s (0:07:50)`
- authz: `91 passed, 14 skipped, 1 warning in 56.17s`
- demo-web: `Test Files  14 passed (14)`, `Tests  235 passed (235)`
- reference web: `Tests  376 passed (376)`

The runs are [CI 46884091602](https://github.com/het-lathiya/Group12/actions/runs/46884091602), jobs `unit`, `api` and `demo-web`. CI's unit count includes 2 provider cases that the coverage command deselects with `-m "not live"`.

The sections below are the earlier measurements. They stay as history, labelled with their own commits.

The test boundaries follow [implementation specification §4.3 and §13](../spec/IMPLEMENTATION_SPEC.md)
and the [TC traceability matrix](../spec/TRACEABILITY_MATRIX.md). A test file's presence establishes
implementation, while the linked execution below establishes a result.

## How the suites work

| Suite | Location and tool | Isolation and purpose | Command |
| --- | --- | --- | --- |
| Unit | `apps/api/tests/unit/`, pytest | Pure validation, budget arithmetic, ranking, routing estimates, fallback and settings; no database required | `make test-unit` |
| Contract | `apps/api/tests/contract/`, pytest/respx | Adapter result/error contracts and generated OpenAPI; recorded Gemini responses under `tests/fixtures/provider_recordings/gemini/`; live tests deselected | `make test-contract` |
| API | `apps/api/tests/api/`, pytest/httpx | Actual FastAPI routes and a migrated PostgreSQL service; verifies responses, persistence and rollback | `make test-api` |
| Authorization | `apps/api/tests/authz/`, pytest | Minted users, another owner's resource returning not-found, unauthenticated routes, body-user-ID rejection and route inventory | `make test-authz` |
| Deployment smoke | `apps/api/tests/smoke/`, pytest | Health/readiness, auth wall and deployment behavior at a supplied URL; excluded from the ordinary suites | `make smoke URL=<api-url>` |
| Web unit/component | `apps/web/tests/unit/`, Vitest/Testing Library in jsdom | Render components, exercise user events, mock the API/auth boundary; shared setup in `tests/setup.ts` | `make test-web` |

`tests/conftest.py` registers shared auth/database fixtures, clears cached settings around tests,
and installs a provider socket guard. Tests marked `live` are the explicit exception, excluded
from ordinary contract CI. `tests/fixtures/db.py` supplies a migrated database and a transaction
rolled back after each test; application commits release a savepoint inside that transaction.
`tests/fixtures/auth.py` supplies synthetic identities and token fixtures. Factory helpers in
individual tests build the smallest relevant domain inputs. No fixture named `factories.py`
exists at this baseline; the specification's example filename is not an implemented fixture.

Recorded provider responses cover successful output, malformed/truncated output, schema failures,
timeouts, rate limits and quota/configuration failures. `respx` controls HTTP replies, the MOCK
adapter supplies named scenarios, and no offline pass is a claim about a live provider.

## White-box techniques in real code

These are selected statement, branch and path examples, not a claim of exhaustive path coverage.
All named files are inside the suites executed by the linked CI runs.

| Technique | Named function | Tests and exercised decisions |
| --- | --- | --- |
| Statement coverage and arithmetic | `app.budget.engine.item_cost`, `split` | `tests/unit/budget/test_engine.py::test_tc_221_per_person_cost_counts_adults_and_children`, `test_tc_297_a_group_price_is_counted_once`, `test_tc_295_a_child_half_line_rounds_half_up_once`, `test_tc_296_a_total_not_divisible_by_three_gives_the_remainder_to_the_first_shares`: price conversion, child factors, group pricing and deterministic remainder allocation (TC-221, TC-295–297) |
| Branch coverage | `app.trips.domain.validate_dates`, `validate_budget` | `tests/unit/trips/test_trip_validation.py::test_tc_071_end_before_start_names_end_date`, `test_a_one_day_trip_is_allowed`, `test_tc_072_fourteen_days_pass_fifteen_are_rejected_with_the_limit`, `test_no_budget_is_allowed`, `test_budget_amount_and_currency_come_together`, `test_tc_073_a_budget_of_zero_or_less_is_rejected`: date order/length and absent/partial/non-positive budget branches |
| Branch and normalization paths | `app.generation.ranking.c_semantic`, `rank_shortlist` | `tests/unit/generation/test_ranking.py::test_c_semantic_is_min_max_over_the_candidates_with_a_chunk`, `test_c_semantic_is_half_when_all_are_equal_and_empty_without_similarities`, `test_tc_451_a_must_visit_place_with_the_lowest_similarity_stays`: absent, tied and varying similarities, followed by shortlist preservation |
| Exception and normal paths | `app.routing.estimate.estimate`, `buffer_minutes`, `TravelEstimate.label` | `tests/unit/routing/test_estimate.py::test_an_exact_multiple_is_not_rounded_further`, `test_identical_points_give_zero`, `test_an_unknown_mode_is_refused`, `test_an_unknown_travel_source_has_no_buffer`, `test_routing_values_are_labelled_estimate_only_for_local_transport`: exact rounding, zero distance, invalid mode/source and source/mode label decisions (TC-236–237) |
| Input-security paths | `lib/auth/redirect.ts::safeNextPath` | `apps/web/tests/unit/auth/redirect.test.ts`: valid local path, query/fragment preservation and parent-segment normalization; missing/absolute/protocol-relative/backslash/control-character inputs take the safe fallback. Parse failure and origin mismatch need separate coverage review rather than assuming every defensive branch is reachable |

## Measured coverage

Source: [Course reports 46124142747](https://github.com/het-lathiya/Group12/actions/runs/46124142747),
measured commit `b3248cf`, conclusion `success`. Both `coverage-api` and `coverage-web` were
downloaded with `gh run download 46124142747 -n coverage-api -n coverage-web -D <temp-dir>`.
The temporary directory is outside the repository. Reproduce the calculations with:

```sh
python3 scripts/course_coverage_summary.py <temp-dir> \
  --run-url https://github.com/het-lathiya/Group12/actions/runs/46124142747 \
  --commit b3248cffa380fffb88f1020dc20f7751b8903d5f
```

Its exact aggregate result lines are:

```text
API_TOTAL lines=9212/9830 (93.71%); branches=1620/1938 (83.59%)
WEB_TOTAL lines=1542/1740 (88.62%); branches=1487/1759 (84.54%)
```

API packages:

| Package | Lines covered/total (%) | Branches covered/total (%) |
| --- | --- | --- |
| app | 93/115 (80.87%) | 6/12 (50.00%) |
| app/ai | 847/852 (99.41%) | 235/238 (98.74%) |
| app/auth | 200/211 (94.79%) | 27/34 (79.41%) |
| app/budget | 263/274 (95.99%) | 30/36 (83.33%) |
| app/core | 466/470 (99.15%) | 85/90 (94.44%) |
| app/db | 455/486 (93.62%) | 17/24 (70.83%) |
| app/evaluation | 289/364 (79.40%) | 46/56 (82.14%) |
| app/generation | 1217/1267 (96.05%) | 200/246 (81.30%) |
| app/itinerary | 968/1113 (86.97%) | 147/226 (65.04%) |
| app/livedata | 889/912 (97.48%) | 215/232 (92.67%) |
| app/places | 1391/1536 (90.56%) | 246/316 (77.85%) |
| app/rag | 713/740 (96.35%) | 160/170 (94.12%) |
| app/routing | 153/153 (100.00%) | 12/12 (100.00%) |
| app/schemas | 321/326 (98.47%) | 19/24 (79.17%) |
| app/trips | 534/590 (90.51%) | 58/98 (59.18%) |
| app/validation | 413/421 (98.10%) | 117/124 (94.35%) |
| TOTAL | 9212/9830 (93.71%) | 1620/1938 (83.59%) |

Web packages/areas:

| Package | Lines covered/total (%) | Branches covered/total (%) |
| --- | --- | --- |
| app | 0/3 (0.00%) | 0/0 (n/a) |
| app/(app) | 207/276 (75.00%) | 224/297 (75.42%) |
| app/(public) | 3/12 (25.00%) | 2/6 (33.33%) |
| app/auth | 0/15 (0.00%) | 0/4 (0.00%) |
| components/auth | 58/66 (87.88%) | 63/73 (86.30%) |
| components/costs | 55/57 (96.49%) | 59/69 (85.51%) |
| components/generation | 58/62 (93.55%) | 82/88 (93.18%) |
| components/itinerary | 217/230 (94.35%) | 216/251 (86.06%) |
| components/labels | 37/38 (97.37%) | 50/52 (96.15%) |
| components/map | 59/62 (95.16%) | 9/10 (90.00%) |
| components/places | 76/80 (95.00%) | 108/130 (83.08%) |
| components/profile | 23/23 (100.00%) | 17/24 (70.83%) |
| components/shell | 38/43 (88.37%) | 51/55 (92.73%) |
| components/states | 20/21 (95.24%) | 48/48 (100.00%) |
| components/trips | 316/334 (94.61%) | 357/406 (87.93%) |
| components/ui | 37/49 (75.51%) | 14/15 (93.33%) |
| components/versions | 28/28 (100.00%) | 42/43 (97.67%) |
| lib | 16/16 (100.00%) | 6/6 (100.00%) |
| lib/api | 212/229 (92.58%) | 98/127 (77.17%) |
| lib/auth | 32/46 (69.57%) | 20/33 (60.61%) |
| lib/validation | 50/50 (100.00%) | 21/22 (95.45%) |
| TOTAL | 1542/1740 (88.62%) | 1487/1759 (84.54%) |

[coverage-summary.txt](../test-reports/course/coverage-summary.txt) contains the same table,
every uncovered module's missing line/branch counts, and the original terminal summaries.
This measures the pre-mutation baseline; tests added during mutation work are not included.

The workflow runs API, authorization, unit and offline contract suites in separate pytest
processes with `--cov=app --cov-branch --cov-append` and XML/HTML/JSON/terminal reports.
Separate processes avoid duplicate test basenames across suites. Web runs `vitest run --coverage`
with explicit `app`, `components` and `lib` inclusion. Live tests are deselected in this workflow,
including the unit live-provider cases; therefore its unit count differs from ordinary CI.
Exact result lines from the downloaded artifacts:

```text
688 passed, 1 warning in 255.26s (0:04:15)
91 passed, 14 skipped, 1 warning in 52.39s
1877 passed, 2 deselected, 1 warning in 31.08s
99 passed, 2 deselected, 1 warning in 29.28s
Test Files  51 passed (51)
Tests  372 passed (372)
```

Coverage is measured over `app` with `--cov-branch`; pytest's terminal `Cover` mixes statements
and branches. The table therefore uses covered/total executable lines and branch arcs from
`coverage.json`, not that mixed percentage. Web uses V8/Istanbul's line and branch counters.
An empty branch denominator is `n/a`. Packages with no executed statements remain visible.
The web report includes `app/`, `components/` and `lib/`, including files the tests never import.
Generated declarations and tool/test configuration are outside that executable scope.

## Final frontend (apps/demo-web)

RUN-124 · IMD-225 · owner: Krrish. The `apps/web` measurements above remain historical reference
evidence. This local run measures final-frontend source and tests at `d8673d4`.
Reproduce from that revision:

```sh
cd apps/demo-web
npm ci
NO_COLOR=1 npm test -- --coverage
```

Vitest and `@vitest/coverage-v8` both resolve to `5.1.2`. Component/page tests use jsdom and
Testing Library; the added dependency versions match the installed `apps/web` lockfile.
`vitest.config.mts` still includes executable TypeScript/TSX under `app/`, `components/` and
`lib/`, including files never imported by a test. Only declarations are excluded from those
paths; tests, tool configuration, generated output and dependencies are outside product scope.
No coverage threshold or product-file exclusions were added. Exact result lines:

```text
Test Files  11 passed (11)
     Tests  152 passed (152)
Statements   : 61.53% ( 1136/1846 )
Branches     : 57.1% ( 968/1695 )
Functions    : 62.06% ( 378/609 )
Lines        : 65.33% ( 899/1376 )
```

The RUN-122B baseline was **4.74% lines (66/1392)** and **3.26% branches (56/1713)**,
with **18 tests**. Its raw evidence is preserved in commit `36d1af1`
(`git show 36d1af1:docs/test-reports/course/coverage-demo-web.txt`). The new run exceeds
RUN-124's line-coverage target. Denominators differ because the landing, sign-in and map
source changed and main added IMD-227 price labels; both measurements include all product files
in the same three source areas.

The table is aggregated from `coverage/coverage-summary.json`, using the reporter's two-decimal
truncation. Detail rows overlap their parent area and are not added to the total again.

| Scope | Lines covered/total (%) | Branches covered/total (%) |
| --- | --- | --- |
| `app/` | 348/773 (45.01%) | 430/1070 (40.18%) |
| `components/` | 330/380 (86.84%) | 347/415 (83.61%) |
| `lib/` | 221/223 (99.10%) | 191/210 (90.95%) |
| **Total final frontend** | 899/1376 (65.33%) | 968/1695 (57.10%) |
| `lib/api.ts` (detail) | 120/120 (100.00%) | 93/98 (94.89%) |
| `lib/session.tsx` (detail) | 69/70 (98.57%) | 64/77 (83.11%) |
| `lib/flags.ts` (detail) | 3/3 (100.00%) | 4/5 (80.00%) |
| `lib/import-progress.ts` (detail) | 15/15 (100.00%) | 15/15 (100.00%) |
| `components/anycity.tsx` (detail) | 80/82 (97.56%) | 114/120 (95.00%) |
| `components/states.tsx` (detail) | 8/8 (100.00%) | 8/8 (100.00%) |
| `components/ui.tsx` (detail) | 53/57 (92.98%) | 65/71 (91.54%) |
| `components/map.tsx` (detail) | 64/65 (98.46%) | 27/31 (87.09%) |
| `app/(app)/trips/new/page.tsx` (detail) | 101/106 (95.28%) | 147/173 (84.97%) |
| `app/(app)/trips/[tripId]/itinerary/page.tsx` (detail) | 136/171 (79.53%) | 173/256 (67.57%) |
| `app/(app)/trips/[tripId]/costs/page.tsx` (detail) | 52/53 (98.11%) | 60/76 (78.94%) |
| `app/(app)/trips/[tripId]/summary/page.tsx` (detail) | 30/30 (100.00%) | 26/32 (81.25%) |

[coverage-demo-web.txt](../test-reports/course/coverage-demo-web.txt) preserves these counters,
every product file and the raw terminal report. The tests exercise user-visible behavior:

- `api.test.ts`: every API method's request/response contract, bearer sessions, structured and
  unreadable failures, refresh/retry, concurrent refresh, expired sessions and cache invalidation.
- `session.test.tsx`: session loading/configuration/error states, auth events, cleanup, sign-out,
  route changes and stale/cancelled/retried loads. `flags.test.ts`, `import-progress.test.ts`
  and `api-any-city.test.ts` retain switch parsing and import/API contract coverage. The inherited
  `price-label.test.ts` also exercises the IMD-227 OpenStreetMap price chips.
- `anycity.test.tsx`: search debounce and Enter, curated/live selection, queued/running polling,
  completed/failed/insufficient-data states, retries, nearby choices and safe citation links.
- `states-ui.test.tsx`, `marketing-auth.test.tsx` and `map.test.tsx`: loading/empty/error/retry
  states, navigation/account/dialog controls, supported marketing copy, sign-in/sign-up/magic
  link/reset outcomes, map selection/fit and unavailable-graphics/style-error fallbacks.
- `pages.test.tsx`: new-trip inputs/validation/retry, itinerary filters/removal/undo/locked stops/
  additions/regeneration/stale plans, cost settings/unknown prices/budget states and summary
  copy/print/duplicate actions. The removal regression exposed an immediate-edit race; the
  itinerary now publishes its loaded plan revision before edit controls accept interaction.

**Honest gap:** dashboard, profile, dedicated edit/explore/generate/versions pages, route wrappers
and layouts still have no directly executed unit lines. Some covered components retain untested
failure/interaction branches. Auth, API, clipboard/print, navigation, motion and the MapLibre engine
use controlled boundaries; these tests do not establish a real provider, network, graphics, CSS,
drag gesture or browser accessibility result. The [Playwright/axe evidence](07-gui-testing.md)
is separate and does not contribute to these counters. Full course coverage is not achieved.

Local validation at the same revision: `npm run lint -- --max-warnings 0` exits successfully
with **0 problems**; `npx tsc --noEmit`, the unit suite and `npm run build` pass. From the repo
root, the complete target also passes with fixture-only configuration:

```sh
NEXT_PUBLIC_SUPABASE_URL=https://placeholder.invalid \
NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key \
NEXT_PUBLIC_API_BASE_URL=/api/v1 \
NEXT_PUBLIC_FEATURES_DISABLED='!any_city_mode' \
API_ORIGIN=http://127.0.0.1:8000 make demo-web-check
```

## Gaps against the course's full-coverage target

The complete machine-derived module list is in the summary, rather than hiding untested
files behind the package average. Concrete remaining work includes:

- API CLI/setup paths: `app/openapi_export.py`, `app/db/reset.py`, `app/evaluation/run.py`
  and seed/index administrative paths such as `app/places/seed.py` and `app/rag/index.py`.
- API state/error branches: `app/itinerary/edits.py`, `app/itinerary/service.py`,
  `app/itinerary/versions.py`, `app/generation/service.py`, `app/trips/service.py`,
  `app/places/live_service.py` and `app/places/live_jobs.py`.
- Lower-level failure decisions: `app/auth/service.py`, `app/budget/service.py`,
  `app/schemas/ai.py` and validation branches in `app/validation/rules.py`.
- Web unexecuted server paths: `app/auth/callback/route.ts` and `app/layout.tsx`;
  partly covered profile/sign-in/sign-up/itinerary/versions pages and shell providers.
- Web component decisions: `components/itinerary/ItemEditor.tsx`, `MoveControls.tsx`,
  `components/places/PlaceDetailDrawer.tsx`, `components/trips/TripWizard.tsx` and
  `components/costs/BudgetSettingsForm.tsx`.
- Web library paths: `lib/auth/redirect.ts`, `lib/auth/supabase.ts`, `lib/auth/useSession.ts`,
  `lib/api/client.ts`, `lib/api/queries.ts`, `lib/api/anyCityClient.ts` and
  `lib/validation/trip.ts`. Some defensive branches may be unreachable under existing guards;
  explain those before adding tests that only mirror implementation.

The original XML/JSON/HTML stays in the CI artifacts. New tests should target the actual
missing behavior, and toolchain/generated code should not be counted as tested product code.

Full coverage is a course target, not an achieved result or a required-check threshold.
The specification's proposed thresholds remain unchanged (NFR-030, TC-334). More line coverage
would still leave semantic gaps: arithmetic boundaries, equivalent mutants, concurrent behavior,
real provider failures and deployment configuration require their own evidence.

Local `make check` and E2E: **not run — operator fast mode; CI covers** (RUN-099 and RUN-138).
Deployment smoke and live variants: **not verified in repo** (no deployed smoke result is recorded at `7b3658d`).
