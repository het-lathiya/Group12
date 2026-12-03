# 12 Not implemented

| Item | Value |
| --- | --- |
| Course document | 12 of the IT314 set ([index](README.md)), IMD-221 |
| Owner | Malhar Mer (RUN-138 final refresh); earlier refresh Nidhi Chauhan (RUN-114B); original document Jeel Fefar |
| Built from | `docs/spec/IMPLEMENTATION_SPEC.md` §2.5 and §2.6, [Amendment A2 §1.2 and §1.3](../spec/AMENDMENT_A2_ANY_CITY.md), [DECISION_REGISTER](../spec/DECISION_REGISTER.md), [deferred.md](../progress/deferred.md), the card status table in [sprint-7.md](../progress/sprint-7.md), and `main` at `7f43f4c` (29 November 2026) |

**Final refresh (RUN-138, 2 December 2026, `main` at `7b3658d`).** §3 now reflects IMD-226 (Overpass backup endpoint, built), IMD-227 (OpenStreetMap prices, built), IMD-229 and IMD-230. The new §8 lists the known limitations of the final product. §4 to §6 are unchanged because the repository records no new result for them: SG-7 is still pre-close and SG-8 has not run. **3 December 2026:** the new §9 lists the testing targets not met and the findings on production (tag `v1.0.0-rc3` = `46b0757`; measurements against `main` at `bda83b7`), and §10 lists the final release limits.

As of **29 November 2026**, this document lists cut work, inactive candidates and uncompleted acceptance/HUMAN work. RUN-114B adds **0 points until gate closure**. Unknown outcomes are **pending staging window**; a merged implementation or draft does not close a human or deployed check.

## 1. Extensions cut (IMD-65)

All nine extensions are cut. IMD-65 cut 26 parts and 57 points. They are not built, there is no route, table or screen for them, and their switches stay off. The OpenAPI contract holds only the MVP operations ([deferred.md](../progress/deferred.md)).

| Card | Title | Points | Lead | Requirements | Switch (cut order) |
| --- | --- | --- | --- | --- | --- |
| IMP-515 | Explain the ranking: "Why this place?" panel | 4 | Jeel | FR-127 | `ranking_explain` (9 of 9) |
| IMP-612 | Optimise day order to cut travel time | 8 | Het | FR-130 | `optimise_order` (6 of 9) |
| IMP-613 | Packing checklist with AI free-text refinement | 9 | Kirtan | FR-088, FR-135 | `packing` (1 of 9) |
| IMP-708 | Natural-language trip intake with confirmation | 8 | Nidhi | FR-128 | `nl_intake` (8 of 9) |
| IMP-709 | "Why this plan" explanations for each day | 5 | Nidhi | FR-129 | `day_explain` (7 of 9) |
| IMP-710 | Rain-aware day swapping with the Open-Meteo forecast | 7 | Manal | FR-131 | `rain_swap` (5 of 9) |
| IMP-711 | "Today" companion view for trip days | 3 | Manasvi | FR-132 | `today_view` (4 of 9) |
| IMP-712 | Budget-fit suggestions when a plan is over budget | 7 | Junaid | FR-133 | `budget_fit` (3 of 9) |
| IMP-713 | Destination and place context cards from Wikivoyage and Wikipedia | 6 | Malhar | FR-134 | `context_cards` (2 of 9) |

As a result, the backend modules prep, weather and context, and the tables of extension migrations 0007 to 0010 of Appendix A, do not exist (IMD-65, IMD-113). The migrations that do exist are `0007_rag_store` (A1), `0008_live_destinations` (A2), `0009_groq_provider` (IMD-223) and `0010_place_images` (IMD-230); these are not extension delivery. Context cards (IMP-713) stay cut: the IMD-230 photos are a different, smaller feature (one Commons photo with its credit), not the cut context cards.

**Cut-list switches of the MVP.** These are different from the extensions. `versions`, `trip_management`, `contingency`, `budget_alerts`, `wishlist`, `alternatives`, `regeneration`, `locks` and `meal_slots` are built. IMD-167 records no MVP cut-list reduction; deployed staging/production switch values are **pending staging window** ([deferred.md](../progress/deferred.md), [SG-7](../progress/gates.md#sg-7-pre-close-criteria)).

## 2. Requirements outside the release

These keep their IDs, but no task, endpoint, table or screen of Sprints 1 to 8 implements them (specification §2.6). Release codes: R2 = Release 2, T1 = Tier 1 (optional), PP = post-project, Stage 2 = fine-tuned model stage.

| Release | Requirements |
| --- | --- |
| Tier 1 (T1) | FR-021 nearby places, FR-090 booking checklist, FR-091 weather-aware clothing, FR-097 PDF export (the IMP-609 print view is the MVP substitute), FR-098 read-only share view, FR-110 booking links and references, FR-111 place feedback, FR-112 saved and rejected signals |
| Release 2 (R2) | FR-006 account and data deletion, FR-070 natural-language modification, FR-077 cheaper alternatives, FR-081 transport to the destination, FR-082 local transport, FR-084 and FR-085 accommodation, FR-086 events calendar, FR-089 documents checklist, FR-093 reminders and emergency resources, FR-096 plan comparison, FR-099 to FR-106 receipts and expenses, FR-107 to FR-109 booking tasks and readiness |
| Post-project (PP) | FR-087 ratings and reviews, FR-092 local tips, FR-113 learning from feedback |
| Stage 2 | FR-048 fine-tuned model adapter (only the `FineTunedProvider` stub exists), FR-049 provider switching with a gate and rollback, FR-121 migration gate, FR-122 governed training data. Stage 2 go or no-go is not decided (OD-13); IMP-706 produced a readiness package of documents only |

Stage 2 gated migration is distinct from the **implemented** Gemini → backup Gemini → optional Groq → labelled rules chain ([IMD-223 record](../progress/parts/IMD-223-groq-provider.md)); the latter is not a trained-model result. Live Groq success is **pending staging window**.

**Excluded by decision (IMD-46).** The project never builds in-app flight or hotel booking, payments, live prices or any booking claim.

## 3. Any-city mode limits (Amendment A2)

### 3.1 Cut from any-city mode (A2 §1.2, future work)

- A function-calling ("agentic") planner. The model keeps the gr-2 and io-2 contract.
- Firecrawl or any scraping of web pages.
- Google Maps grounding, Google Search grounding, the Google Places API and the switch `live_grounding`.
- A paid Gemini key, or any spend beyond the existing free key.
- LLM-as-judge evaluation.
- Parsing the OpenStreetMap `opening_hours` tag. Live places have no hours rows, so their hours are shown as unknown.
- Prices from guide text. Prices from OpenStreetMap tags were cut by A2 §1.2 and later allowed in a narrow form by IMD-227: `fee=no` (free) or one `charge` amount in the destination currency, labelled "OpenStreetMap (not checked)". Ranges, lists, `fee=yes`, other currencies and conditional text stay unknown.

### 3.2 Limits and inactive or unimplemented follow-ups

| Limit / missing work | State and source |
| --- | --- |
| `any_city_mode` is a gated release configuration. | API and web both need `!any_city_mode`; production ON requires the IMD-220 checks. Actual release state and ACC-20–23/TC-491 results are **pending staging window** ([acceptance](../acceptance/any-city.md), [deploy window](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801)). |
| Country, time-zone and currency data is a supported static table, not a promise of rich data in every settlement. | [A2 §5–6](../spec/AMENDMENT_A2_ANY_CITY.md); missing country codes still fail validation, and live prices/hours remain unknown. |
| A city below the minimum-places gate is not plannable. | The default is 40 usable places; the [D6 fix](../progress/parts/RUN-105B-D4-D6-overpass-nearby.md) bounds nearby suggestions and permits no suggestion. It no longer substitutes an unverified distant capital. Staged ACC-21 evidence is **pending staging window**. |
| Import caps and public-provider dependency remain. | Default per-user/global daily caps are 5/50 (IMD-217); Nominatim/Overpass/MediaWiki limits apply. [RUN-107](../test-reports/live-local-2026-11-28b.md) records real Overpass failures; retries do not guarantee availability. |
| **PD-105C-1: queued-embeddings response field is not implemented.** | Background re-embedding exists, but the current [ImportState](../../apps/api/app/places/live_schemas.py) / [any-city contract](../../contracts/openapi.any-city.v1.json) exposes no queued-embedding count. This proposal label is requested by RUN-114B; no earlier accepted decision/part record was found. Approval and any future contract change are **pending staging window**; [inspection record](../progress/parts/RUN-114B-course-contribution.md). |
| Overpass backup endpoint: built, not seen answering live. | IMD-226 (`18f65ef`, 30 November): the main endpoint is retried for up to 120 s, then each `OVERPASS_FALLBACK_URLS` entry is tried once (default `overpass.private.coffee`). In RUN-129 the main endpoint's 502s were cleared by retries, so the backup was not needed. A backup answering in a recorded run, and the deployed setting, are **not verified in repo**. |
| A completed import is not proof of a fully embedded index. | [RUN-107](../test-reports/live-local-2026-11-28b.md) left Kyoto partial; retrieval used lexical fallback. [N3 pause](../progress/parts/RUN-109B-N3-reembed-pause.md) stops repeated calls until the observed resume deadline. Full production demo-city counts are **pending staging window**. |
| Guide-source failure and model citation selection can yield no guide citations. | IMD-218 permits imports without guides when the guide source fails. [N4](../test-reports/n4-diagnosis-2026-11-29.md) separately found supplied guides in the prompt but no emitted guide IDs; emitted place IDs were preserved. No guaranteed guide-use improvement is claimed. |
| Prompt `itinerary_generate/v4` exists but is inactive. | IMD-220(e), [v4 result](../progress/parts/IMP-732-gemini-v4-result.md); v2 stays active. |
| Prompt `itinerary_generate/v5` is the code default from 30 November 2026; guide citations are measured in one city only. | IMD-224; RUN-111b [v5 evaluation](../test-reports/prompt-v5-eval-2026-11-29.md): Pushkar, 3/3 valid and usable, guide citations in 3/3 plans. Other cities are not measured; v2 is kept for rollback. Guide citations stay the model's choice: RUN-129 had 1 and RUN-132 had 0 on Pushkar ([live-final](../test-reports/live-final-2026-12-01.md)). IMD-224 records that the staging and production templates still set v2 until a separate reviewed change; `96b63ff` later put v5 into those templates. The deployed value is **not verified in repo**. |
| Large-import deployment memory/CPU and responsiveness (G12) are unmeasured. | [Readiness G12](../test-reports/any-city-readiness.md#7-gap-list), owners Kirtan/Manal; **pending staging window**. |

## 4. Open HUMAN and data items

The [current Sprint 7 ledger](../progress/sprint-7.md) and [SG-7 pre-close](../progress/gates.md#sg-7-open-items)
keep these activities open at `7f43f4c`. Templates, local automated checks and imported live
cities do not supply the missing observations or a team decision.

| Card | Missing evidence / decision | Owner | Result |
| --- | --- | --- | --- |
| IMP-113 | Remaining account facts, provider spending-control validation and deployed configuration. | Kirtan, Junaid, Nidhi | pending staging window |
| IMP-114 | Stakeholder interviews and anonymous findings; no completed interview record is in this snapshot. | Junaid, Krrish | pending staging window |
| IMP-603 / PD-AC-1 | Second curated destination files/load or a recorded decision accepting a live-tier substitute. PD-AC-1 stays open in IMD-220; existing live plans do not award IMP-603 points. | Junaid, Manya, Kirtan; team decision | pending staging window |
| IMP-611 | Usability session 1 and findings, beyond the template. | Junaid, Krrish | pending staging window |
| IMP-703 | Real iOS/Android and desktop screen-reader sessions, findings and fixes. [Axe results](../test-reports/accessibility-sprint7.md) are automated supporting evidence only. | Junaid (runs), Krrish (records) | pending staging window |
| IMP-704 | Usability session 2 and top-issue fixes, after IMP-611. | Manasvi, Junaid | pending staging window |
| IMP-706 | Blueprint E1–E7 confirmation; Stage 2 package remains Proposed and no model is trained. | Manya | pending staging window |
| IMP-707 | Timed clean-account setup/deployment trials, new-member user-guide trial and screenshot completion. | Malhar, Kirtan, Jeel | pending staging window |

## 5. Sprint 8 work still uncompleted

| Card | Recorded preparation | Missing result |
| --- | --- | --- |
| IMP-801 | Production templates/pre-deploy checks and the [ten-minute demo/seven-minute video plan](../demo/README.md) exist. | Tagged production, smoke, data/prompt freeze, two measured rehearsals, actual recording/upload and fallback drill: **pending staging window**. |
| IMP-802 | Earlier D/N fixes have records; no completed rehearsal-defect sign-off is recorded. | Rehearsal triage, regression-backed fixes/workarounds and repeat smoke/redeploy: **pending staging window**. |
| IMP-803 | [T-24 h / T-1 h / T-10 min checklist](../demo/pre-demo-checklist.md) is a template. | Actual checks, names/times, snapshot, sample plans, video/offline copy and attendance: **pending staging window**. |
| IMP-804 | Reports, slides and unsigned contribution drafts exist. | TC-397 human review, ratings, marks split, signatures and measured talk: **pending staging window**. |
| IMP-899 | [Sprint 8 index](../progress/sprint-8.md) lists remaining work; SG-8 has not run. | Final CHK-01–25 evidence/exceptions plus A2 CHK-26, release tag, submission confirmation and evaluation-period availability checks: **pending staging window**. |

The marks and signature fields in [the contribution draft](15-contribution.md) remain
`[team to fill]`; no human score or attendance is invented.

## 6. Staging acceptance and remaining readiness checks

[RUN-112](../test-reports/main-readiness-2026-11-29.md) records a green offline readiness
baseline, production web build, linear migration `0009`, packaging and main E2E. It retains
the first API test failures, the explicit-MOCK rerun and N5 (local provider leakage in CLI
tests). No result from parallel RUN-114A is assumed in this snapshot. Its all-ref scan found
an endpoint hostname on an off-main branch; it is not a zero-finding scan or a reported key leak.

Actual ACC-01–ACC-23, staging deploy/smoke/live smoke, TC-491, G12, deployed security,
Gemini/Groq status, attribution/User-Agent/configuration review and production smoke are
**pending staging window**. The [planned 1 December window](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801)
is not an observed result. [SG-7](../progress/gates.md#sg-7-gate-decision) is pre-close/not
passed, no tag is created, and [RC1](../acceptance/rc1.md) keeps per-scenario staging results open.

## 7. Final frontend `apps/demo-web`: what `apps/web` had that it does not (IMD-225, RUN-122A)

`apps/demo-web` became the deployed frontend on 30 November 2026 ([03 §9](03-system-design.md#9-web-tier-the-final-frontend-appsdemo-web-imd-225)). Both apps have the same routes (landing, sign-in, sign-up, dashboard, profile, trips/new and the seven trip pages). This list was first made at `e9424c9` and updated on 2 December 2026, when the gaps in FR-009, FR-010, FR-012 to FR-014, FR-017, FR-018, FR-061, FR-063, FR-072 and FR-094 were closed in code, with component tests (no browser or live test has been run on these changes). `apps/web` stays in the repository as the tested reference and the rollback target.

| Missing in `apps/demo-web` | In `apps/web` | Effect |
| --- | --- | --- |
| Default trip preferences (FR-004) | `components/profile/ProfileForm.tsx` | The profile has no default preferences, so new trips are not pre-filled |
| Edit trip settings (FR-011) | `trips/[tripId]/edit` (`TripWizard` with `editId`), `StalePlanBanner.tsx` | No link opens the settings of a planned trip; the "Plan out of date" label has no action of its own |
| Rename a trip (FR-015) | `components/trips/TripActionsMenu.tsx` | Trips can be duplicated, archived, restored and deleted, but not renamed; the delete prompt says it cannot be undone, although the API keeps deleted trips for 30 days |
| Tag filter (FR-019) | `components/places/PlaceFilterBar.tsx` | Search matches tags, but there is no tag filter. Unknown suitability is also not shown in `apps/demo-web` (not compared with `apps/web`) |
| Swap a stop for an alternative | `components/itinerary/AlternativesDialog.tsx` (API-29, `alternatives` switch) | Not offered (FR-065) |
| "AI-written" badge on each note | `components/labels/AiBadge.tsx` | One plan-level chip instead: **AI plan • provider** or **Rule-based plan** |
| Destination tier badge on trip pages | `components/labels/TierBadge.tsx` | The **Curated / Live data** chip appears only in city search results; live stops carry **OpenStreetMap** badges |
| "Known costs only: N stops have no price" line | `components/costs/CostBreakdown.tsx` | Each live stop shows **Price unknown**; the cost page has no count of unpriced stops |
| Generated API types and the stack libraries | openapi-typescript + openapi-fetch, TanStack Query, react-hook-form + zod, shadcn/ui, dnd-kit | `lib/api.ts` types are hand-copied from `contracts/` and can drift; `make openapi-check` does not cover them |
| Test depth | 14 Playwright spec files (keyboard, ownership, provider failure, map, reopen, edits and more), 51 Vitest files | 9 Playwright tests in 2 spec files and 270 unit and component tests in 17 files (CI at `bda83b7`); keyboard, ownership and provider-failure journeys are tested only on `apps/web` |

### 7.1 Groq reliability

Groq is the optional third step of the chain (IMD-223). It is tested offline with recorded responses; the live probe was intermittent: one reproduction valid and usable, a later probe HTTP 400 ([contract record](../progress/parts/IMD-223-groq-contract.md)). No reliable live Groq plan is claimed; when Groq fails, the traveller gets the labelled rule-based plan. Later live runs did not change this: in RUN-129 Groq gave one repaired plan that left out a whole day (D-F1, since fixed in validation), and in RUN-132 all 4 Groq calls failed the schema (§8).

## 8. Known limitations of the final product (RUN-138)

These are true of `main` at `7b3658d`. Each row names the record that shows it.

| Limitation | What happens | Source |
| --- | --- | --- |
| Groq output fails the schema | Groq `openai/gpt-oss-20b` returned `schema_violation` on all 4 live calls of RUN-132; the repair also failed, so the chain ended in the labelled rule-based plan. Groq is therefore not a working third provider in the recorded runs. Offline recorded-response tests pass | [live-final-2026-12-01.md](../test-reports/live-final-2026-12-01.md) (RUN-132, D-F1 row and "External"); [IMD-223 contract record](../progress/parts/IMD-223-groq-contract.md) |
| Gemini fallback model never exercised | `GEMINI_FALLBACK_MODEL_ID` was not set in RUN-129 or RUN-132; the branch is covered only by offline tests | same report, D2 and check 4 |
| Curated places have no photos | Photos need a stored OSM `wikidata` or `wikipedia` link. Curated places have none, so Sampleton and Ahmedabad show neutral category pictures. Live places imported before migration `0010` need a forced re-import and the backfill command | IMD-230 |
| No live photo import is recorded | The photo path is shown by unit and contract tests (`tests/unit/livedata/test_photos.py`, `apps/demo-web/tests/unit/place-photo.test.tsx`). No test report in the repository shows a live city import that stored Commons photos | IMD-230; `docs/test-reports/` |
| Embedding daily quota | The team's Gemini embedding quota limits how many new chunks a day can be embedded. RUN-129 kept a guard of 250 new chunks and could not run an international city (C3), because a completed import embeds at least 40 chunks and only 17 were left. Chunks over the quota stay queued and retrieval falls back to lexical ranking until a later re-embed round (N3) | RUN-129 C3 and "Quota use"; [N3 record](../progress/parts/RUN-109B-N3-reembed-pause.md) |
| International city not verified live after the fixes | Kyoto completed in RUN-107 with a partial index. No international city ran in RUN-129 or RUN-132 | [live-local-2026-11-28b.md](../test-reports/live-local-2026-11-28b.md), RUN-129 C3 |
| OpenStreetMap prices not exercised live | No live city in RUN-129 had a usable `fee` or `charge` tag, so every live item showed "Price unknown" | RUN-129 C1; IMD-227 |
| Missing-day repair not seen with a real model output | The rule and its tests pass, but no live model returned a plan with a missing day in RUN-132 | RUN-132 D-F1 row |
| Notability fix not re-checked live | The Udaipur case that led to IMD-229 (no City Palace, Monsoon Palace or lakes) has no recorded live re-run after the fix | IMD-229 |
| Live prices, booking and payments | Never built: no in-app flight or hotel booking, no payment flow, no live price lookup | IMD-46 |
| Deployed state | Production runs tag `v1.0.0-rc3` = `46b0757`, deployed by [Deploy production 46978361621](https://github.com/het-lathiya/Group12/actions/runs/46978361621) (log: `deploying 46b07576cea3c84cc4ccbd711a8d073aeb8754a8`). The run's `headSha` `bda83b7` is the `main` revision the workflow was started from; `46b0757..bda83b7` changes only `docs/`. `PRODUCTION_FEATURES_DISABLED=!any_city_mode` (any-city ON). URL, tag and smoke result: §10 and the [production record](../progress/parts/IMP-801-production.md) | [gates.md](../progress/gates.md) SG-8 "not run" |

## 9. Testing targets not met and production findings (3 December 2026, `bda83b7`)

Measured on `main` at `bda83b7`. Production runs tag `v1.0.0-rc3` = `46b0757`; `46b0757..bda83b7` changes only `docs/`, so the deployed application code is the same. Evidence is in [05](05-unit-testing.md), [07](07-gui-testing.md), [08](08-mutation-testing.md) and [09](09-non-functional-testing.md).

| Item | Target | What was measured | Status |
| --- | --- | --- | --- |
| Code coverage, API | 100% (course guideline) | 93.64% lines, 84.04% branches | **Not met.** Largest gaps: evaluation CLI paths, itinerary edit and version error branches, trip service error branches |
| Code coverage, reference web `apps/web` | 100% | 88.62% lines, 84.59% branches | **Not met** |
| Code coverage, final frontend `apps/demo-web` | 100% | 79.62% lines, 73.52% branches | **Not met.** Mostly page code under `app/` |
| Mutation testing of `apps/demo-web` | A mutation score for the deployed frontend | No mutation set-up; scores exist for `apps/web` (93.18%) and three API modules (92.22%) | **Not done** |
| Staging acceptance ACC-01 to ACC-23 | Run on staging and recorded | Covered by CI E2E with MOCK and FAKE providers only | **Not verified in repo** |
| Load, uptime, device and screen-reader tests | NFR targets | Single-client latency samples on production only | **Not done** |
| Security response headers | None specified (PD-RUN-081-1) | Neither service sends HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`; plain `http://` returns 502 instead of redirecting to HTTPS | **Gap** |
| Landing page content | Shows what a user can pick | The landing hero and prompt chips name Jaipur, Mumbai, Manali, Udaipur and Kochi, which come from the SAMPLE data in `apps/demo-web/lib/data.ts`. The curated destination list holds Ahmedabad only; other cities need the any-city search and a live import | **Gap** |


## 10. Final release limits and items not verified (3 December 2026)

Production runs `v1.0.0-rc3` on `46b0757` ([production record](../progress/parts/IMP-801-production.md)). This replaces the "Deployed state" row of §8: the production URL, switch state, smoke result and release tag are now recorded there. The items below are still limits or have no recorded result.

| Item | What happens or what is missing | Source |
| --- | --- | --- |
| Google consent screen shows the Supabase domain | Google sign-in works through the Supabase callback, so the consent screen names the Supabase project domain, not TripBook's own domain, until Google completes brand verification | IMD-232; [deployment.md §11](../guides/deployment.md#11-google-sign-in-provider-imd-232) |
| Consent-screen pages hosted outside AWS | The OAuth consent screen's home, privacy and terms links point to `nidhi9864.github.io`, because a `*.on.aws` host is not a top private domain and cannot be an authorized domain. The app also serves `/privacy/`, `/terms/` and `/support/` itself | IMD-232 |
| Place photos only where a free photo exists | A place shows a photo only when it has a Wikidata or Wikipedia link and that item has a free Wikimedia Commons photo. Every other place shows a neutral category picture | IMD-230, IMD-229 |
| Prices and opening hours unknown | Where OpenStreetMap has no `fee`, `charge` or `opening_hours` tag, a live place shows "Price unknown" or no hours. Nothing is estimated in their place | IMD-227 |
| Usability sessions not done | No usability notes were supplied. Usability session 1 and 2 (IMP-611, IMP-704) and the device and screen-reader checks (IMP-703) have no recorded result; [usability-1/findings.md](../acceptance/usability-1/findings.md) is an empty template | [gates.md](../progress/gates.md) SG-7 row 5 |
| Final tag `v1.0.0` | Not on the remote at the time of this record (`contract-v1`, `v1.0.0-rc2`, `v1.0.0-rc3` only) | SG-8 row 11 |
| Demo-city re-import on rc3 | Not verified: no record of the re-import results on production | [production record](../progress/parts/IMP-801-production.md) |
| Google sign-in on production | Reported working by the team on 3 December; no test output or screenshot is in the repository | production record |
| Deployed security checks | TC-352 headers, TC-433, TC-434, TC-436, the ECR scan and the bundle and log secret checks are not verified on the deployed release | SG-7 row 4 |
| D-01 staging Gemini `config_error` | Still open; no staging or production GEMINI generation is recorded | SG-7 row 14 |
| Demo rehearsal, backup video, final checklist | Not verified: no rehearsal recorded, no video link, `docs/acceptance/final-checklist.md` does not exist | SG-8 rows 4, 5, 6 and 12 |
| Live evaluation and cost on the release commit | Not verified: the live numbers are from 19–20 November and 1 December; only an offline MOCK evaluation ran on the final commit (45/45 usable) | SG-7 row 6 |
| Clean-account and new-member document trials | Not recorded | SG-7 row 7 |
