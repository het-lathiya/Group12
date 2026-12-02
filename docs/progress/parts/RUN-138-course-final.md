# RUN-138 · Course documents final refresh (IT314 items 1–9, 11–13)

| Field | Value |
| --- | --- |
| Run id | RUN-138 |
| Card | IMD-221 course deliverables (0 points) |
| Part | course-final (multi-owner) |
| Record owner | Nidhi Chauhan |
| Operator | Nidhi |
| Status | PR_OPEN |
| Branch | `docs/course-final` |
| Base commit | `7b3658d` (`origin/main`, 2 December 2026) |
| Date | 2 December 2026 |

## Goal

The course documents must match the final product on `main` at `7b3658d`. Every fact is taken from the repository: the specification and amendments A1 and A2, DECISION_REGISTER IMD-01 to IMD-230, TRACEABILITY_MATRIX, gates and sprint ledgers, part records, migrations up to `0010`, `apps/api`, `apps/demo-web` and the test reports. No application code changed.

## Files by owner

Each owner's commit is authored and committed by that owner.

| Owner | Files |
| --- | --- |
| Nidhi Chauhan | `docs/course/01-requirements.md`, this record |
| Jeel Fefar | `docs/course/02-sprints/sprint-7.md`, `docs/course/02-sprints/sprint-8.md` |
| Malhar Mer | `docs/course/03-system-design.md`, `docs/course/12-not-implemented.md`, `docs/course/README.md` |
| Manal Patel | `docs/course/04-object-design.md`, `docs/course/11-design-diagrams.md` |
| Mohammad Junaid Kureshi | `docs/course/05-unit-testing.md`, `docs/course/06-system-testing.md` |
| Krrish Kamani | `docs/course/07-gui-testing.md`, `docs/course/09-non-functional-testing.md` |
| Manya Rana | `docs/course/08-mutation-testing.md` |
| Manasvi Rathore | `docs/course/13-ui-ux.md` |

No generated diagram image was added: see "Diagrams" below.

## What changed per document

| Doc | Change |
| --- | --- |
| 01 | Final-state scope. LIVE rows FR-141 to FR-145 get a status and a proving ID each. New §3A has final-state stories FS-01 to FS-14: any-city, OSM prices, guide citations, photos, notability, the AI chain, empty-day fix, Overpass backup, demo-web Must gaps, explore accessibility, landing cards, and booking excluded. Each is marked implemented, partial or not implemented with its proving ID. Also: NFR-051 and NFR-052 evidence, actors Groq, rule-based planner and Wikimedia Commons, UC-16 photos, and the Sprint 8 status note |
| 02 sprint-7 | Final-state sequence diagram (live import with RAG indexing, seen from demo-web `ImportProgress`) and class diagram (live-data providers, `rag/service.py`, demo-web modules) |
| 02 sprint-8 | Table of work merged from 30 November to 2 December, a production-release note ("not verified in repo"), a final-state sequence diagram (photos and notability from import to the itinerary page) and a class diagram (photo provider, `places/photos.py`, `Place` columns of `0010`, ranking, demo-web `place-photo.tsx`). The v5 prompt line is corrected |
| 03 | Migrations to `0010`; Overpass backup endpoint, Commons and OpenFreeMap in the deployment diagram; live import sequence with photos and embedding; demo-web map is MapLibre plus OpenFreeMap; test counts; new §10 final-state table |
| 04 | `PhotoProvider`, `WikimediaPhotos` and `FakePhotos` in §2.2; photos in places (§3.3); `live_notability` (§3.4); `Place` columns (§4); `place_photo_tsx` (§6.1); new §7 change list |
| 05 | New "Final measurement" section with API and demo-web coverage re-run at `7b3658d`, the gap to 100% and why, and CI lines; the `apps/web` numbers are kept as the reference app |
| 06 | Final-state section: CI and E2E lines at `7b3658d`, black-box results of RUN-129 and RUN-132, and ACC status ("not verified in repo") |
| 07 | Final-state section: the 6 demo-web Playwright titles and result, axe pages including explore, the RUN-136 explore fixes and the RUN-129 browser checks |
| 08 | Final re-run section: web re-measured; API carried over with its original SHA and date, and why |
| 09 | Final-state section: performance (RUN-129, RUN-132), accessibility, security (authz 404, 429 rate limit, prompt injection, audits) and reliability |
| 11 | Photo and notability steps in the any-city activity; new §7 activity of the AI provider chain from `pipeline.py` and `gemini.py` |
| 12 | Owner and date; IMD-226 and IMD-227 limits updated; v5 template note; demo-web test counts; Groq note; new §8 known limitations |
| 13 | §6 rewritten for TripBook (`apps/demo-web`): screens, navigation, design tokens, content rules, wireframe-level layout, accessibility evidence and the existing screenshots; missing screenshots marked "Screenshots added in RUN-140" |
| README | Final-state date and summary, and the index of items 1 to 15 with links and owners |

## Re-measured in RUN-138 and carried over

| Item | Re-measured or carried over | Value and source |
| --- | --- | --- |
| API coverage | re-measured at `7b3658d` | lines 10189/10886 (93.60%), branches 1873/2230 (83.99%) |
| demo-web coverage | re-measured at `7b3658d` | lines 1181/1562 (75.60%), branches 1479/2101 (70.39%) |
| `apps/web` coverage | carried over, labelled as the reference app | 88.62% lines at `b3248cf` (RUN-099) |
| Web mutation score | re-measured at `7b3658d` | 93.18% |
| API mutation score | carried over | 92.22%, application source `77e52ba`, recorded 28 November 2026 (`b40b00a`) |
| CI and E2E result lines | read from the job logs of runs 46884091602 and 46884091633 (`7b3658d`) | quoted in 05, 06, 07 and 09 |
| Live results | carried over | [live-final-2026-12-01.md](../../test-reports/live-final-2026-12-01.md) (RUN-129 at `accebf3`, RUN-132 at `c9131cc`) |
| Staging and production results | not in the repository | marked "not verified in repo" |

## Commands and results

All commands were run from the repository root in this worktree, unless a path is shown.

| Command | Result line |
| --- | --- |
| `make setup` | exit 0 (`setup: core.hooksPath set to .githooks`) |
| `npm ci --prefix apps/demo-web` | `found 0 vulnerabilities` |
| API coverage: `pytest tests/<suite> -m "not live" --cov=app --cov-branch --cov-append` for api, authz, unit, contract, against a throwaway `pgvector/pgvector:pg16` container on port 5433 with the test auth stub, migrated to `0010` (container removed afterwards) | `711 passed, 1 warning in 440.99s (0:07:20)`; `91 passed, 14 skipped, 1 warning in 54.19s`; `2151 passed, 2 deselected, 1 warning in 31.57s`; `126 passed, 2 deselected, 1 warning in 26.89s` |
| API coverage total from `coverage.json` | `API_TOTAL lines=10189/10886 (93.60%); branches=1873/2230 (83.99%)` |
| `cd apps/demo-web && NO_COLOR=1 npx vitest run --coverage` | `Test Files  14 passed (14)`; `Tests  235 passed (235)`; `Lines        : 75.6% ( 1181/1562 )`; `Branches     : 70.39% ( 1479/2101 )` |
| `make mutation-web` (15 min limit; 16:32:02 to 16:33:01 UTC) | `Final mutation score of 93.18 is greater than or equal to break threshold 0`; `Done in 57 seconds.`; exit 0 |
| `timeout 25m make mutation-api` | `/bin/bash: uv: command not found`; `make: *** [Makefile:210: mutation-api] Error 127` |
| `npm audit --prefix apps/demo-web` | `found 0 vulnerabilities` |
| `npm audit --prefix apps/web` (16:43 UTC) | `14 moderate severity vulnerabilities` (0 high, 0 critical; through `@stryker-mutator/core`, `@stryker-mutator/vitest-runner`, `shadcn`) |
| `make lint` | exit 0; `All checks passed!`; `292 files already formatted`; `All matched files use Prettier code style!` |
| Link check on `docs/course` (a small Python script in the operator's scratch folder, not committed: relative paths and heading anchors) | `checked=675 broken=2` before this record existed: (1) this record, now added; (2) `sprint-3.md` → `gates.md#open-items-1`, a false positive because the script does not add GitHub's `-1` suffix for the second "Open items" heading |
| `gh run view` and `gh api .../jobs/<id>/logs` for CI 46884091602 and E2E 46884091633 | all jobs `success`, staging and attribution `skipped`; result lines quoted in the documents |

Not run:

| Command | Reason |
| --- | --- |
| `make check` | operator fast mode; CI covers |
| `make e2e` | operator fast mode; CI covers (the demo-web E2E result on `7b3658d` is quoted from CI) |
| Mermaid rendering (`npx @mermaid-js/mermaid-cli`) | not installed on the operator's machine and not available offline; not downloaded |
| `make mutation-api` | `uv` is not installed; `mutmut` is not in the API virtual environment |

## Diagrams

Every new diagram is Mermaid in the Markdown. No PNG was rendered, because the Mermaid CLI is not installed on the operator's machine. The new blocks were checked by hand for known syntax traps: no semicolons in sequence text, no labelled classes with bodies, no generic types with commas, and no reserved node id `end`. They have not been rendered.

The submission builder (`make submission-zip`) renders all Mermaid with mmdc and stops on a rendering failure. Its next run is therefore the first render check of these blocks.

Sprints 1 to 6 were not changed. They are as they were when the RUN-122A submission build rendered them.

## Acceptance criteria

| Criterion | Status | How |
| --- | --- | --- |
| 01: FR/NFR, use cases and stories include A2 any-city, photos and the AI chain, each story marked with a proving ID | verified | §2 LIVE table, §3A FS-01 to FS-14, §4 UC-16, actors |
| 02: one sequence and one class diagram for each of Sprint 7 and Sprint 8 | verified (Mermaid only) | "Final-state diagrams (RUN-138)" in both files; no PNG, reason above |
| 02: sprints 1 to 6 still render | not verified | not re-rendered (no Mermaid CLI); files unchanged |
| 03, 04, 11: final architecture and diagrams with real names | verified | names checked with `grep` against `apps/api/app` and `apps/demo-web` at `7b3658d` |
| 05: coverage re-run with SHA and date, 100% target and gap | verified | "Final measurement" section |
| 06, 07, 09: updated with links to records; production-only results marked | verified | "Final state" sections |
| 08: mutation re-run or carried over with reason | verified | web re-run; API carried over (`uv` missing) |
| 12: cut, postponed, A2 limits, known limitations | verified | §1, §2, §3, §8 |
| 13: TripBook screens, flows, tokens, screens list | verified | §6; existing screenshots linked; missing ones marked for RUN-140 |
| README: index of items 1 to 15 and the final-state date | verified | README |
| Only the listed files touched | verified | `git diff --stat origin/main..HEAD` |

## Blockers and open issues

- **IMD-228 and IMD-231 are not in the register.** The run prompt names IMD-01 to IMD-231, but `docs/spec/DECISION_REGISTER.md` at `7b3658d` has no IMD-228 and no IMD-231 row. Nothing cites them.
- **Not in the repository, so not claimed:** staging and production results. These are the production URL, the release tag, production smoke, the production switch state, the production `WEB_APP_DIR`, ACC-01 to ACC-23 and SG-8.
- **Screenshots missing:** none is in the repository for explore, edit, profile, place details or a stop with a Commons photo. 13 says "Screenshots added in RUN-140".
- **No raw evidence files for the RUN-138 measurements:** the raw coverage and mutation outputs were not committed, because `docs/test-reports/course/` is outside this run's file list. The exact result lines are in this record and in 05 and 08.

## Proposed decisions

None.
