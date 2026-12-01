# 12 Not implemented

| Item | Value |
| --- | --- |
| Course document | 12 of the IT314 set ([index](README.md)), IMD-221 |
| Owner | Nidhi Chauhan (RUN-114B refresh; original document Jeel Fefar) |
| Built from | `docs/spec/IMPLEMENTATION_SPEC.md` §2.5 and §2.6, [Amendment A2 §1.2 and §1.3](../spec/AMENDMENT_A2_ANY_CITY.md), [DECISION_REGISTER](../spec/DECISION_REGISTER.md), [deferred.md](../progress/deferred.md), the card status table in [sprint-7.md](../progress/sprint-7.md), and `main` at `7f43f4c` (29 November 2026) |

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

As a result, the backend modules prep, weather and context, and the tables of extension migrations 0007 to 0010 of Appendix A, do not exist (IMD-65, IMD-113). The migrations that do exist are `0007_rag_store` (A1), `0008_live_destinations` (A2) and `0009_groq_provider` (IMD-223); these are not extension delivery.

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
- Prices from OpenStreetMap `fee` or `charge` tags or from guide text. Live places have no price.

### 3.2 Limits and inactive or unimplemented follow-ups

| Limit / missing work | State and source |
| --- | --- |
| `any_city_mode` is a gated release configuration. | API and web both need `!any_city_mode`; production ON requires the IMD-220 checks. Actual release state and ACC-20–23/TC-491 results are **pending staging window** ([acceptance](../acceptance/any-city.md), [deploy window](../guides/deployment.md#82-deploy-window-of-1-december-2026-imp-801)). |
| Country, time-zone and currency data is a supported static table, not a promise of rich data in every settlement. | [A2 §5–6](../spec/AMENDMENT_A2_ANY_CITY.md); missing country codes still fail validation, and live prices/hours remain unknown. |
| A city below the minimum-places gate is not plannable. | The default is 40 usable places; the [D6 fix](../progress/parts/RUN-105B-D4-D6-overpass-nearby.md) bounds nearby suggestions and permits no suggestion. It no longer substitutes an unverified distant capital. Staged ACC-21 evidence is **pending staging window**. |
| Import caps and public-provider dependency remain. | Default per-user/global daily caps are 5/50 (IMD-217); Nominatim/Overpass/MediaWiki limits apply. [RUN-107](../test-reports/live-local-2026-11-28b.md) records real Overpass failures; retries do not guarantee availability. |
| **PD-105C-1: queued-embeddings response field is not implemented.** | Background re-embedding exists, but the current [ImportState](../../apps/api/app/places/live_schemas.py) / [any-city contract](../../contracts/openapi.any-city.v1.json) exposes no queued-embedding count. This proposal label is requested by RUN-114B; no earlier accepted decision/part record was found. Approval and any future contract change are **pending staging window**; [inspection record](../progress/parts/RUN-114B-course-contribution.md). |
| Automatic secondary Overpass endpoint failover is not implemented. | The provider uses the configured endpoint; [D4/D6 record](../progress/parts/RUN-105B-D4-D6-overpass-nearby.md) leaves a secondary endpoint unapproved/unverified. [N4 diagnosis](../test-reports/n4-diagnosis-2026-11-29.md) used a **manual local override** to another endpoint; this is not deployed automatic failover. Production/staging endpoint verification is **pending staging window**. |
| A completed import is not proof of a fully embedded index. | [RUN-107](../test-reports/live-local-2026-11-28b.md) left Kyoto partial; retrieval used lexical fallback. [N3 pause](../progress/parts/RUN-109B-N3-reembed-pause.md) stops repeated calls until the observed resume deadline. Full production demo-city counts are **pending staging window**. |
| Guide-source failure and model citation selection can yield no guide citations. | IMD-218 permits imports without guides when the guide source fails. [N4](../test-reports/n4-diagnosis-2026-11-29.md) separately found supplied guides in the prompt but no emitted guide IDs; emitted place IDs were preserved. No guaranteed guide-use improvement is claimed. |
| Prompt `itinerary_generate/v4` exists but is inactive. | IMD-220(e), [v4 result](../progress/parts/IMP-732-gemini-v4-result.md); v2 stays active. |
| Prompt `itinerary_generate/v5` is active from 30 November 2026; guide citations are measured in one city only. | IMD-224; RUN-111b [v5 evaluation](../test-reports/prompt-v5-eval-2026-11-29.md): Pushkar, 3/3 valid and usable, guide citations in 3/3 plans. Other cities are not measured; v2 is kept for rollback. |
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
| Test depth | 14 Playwright spec files (keyboard, ownership, provider failure, map, reopen, edits and more), 51 Vitest files | 5 Playwright tests in 2 spec files and 213 unit and component tests in 12 files (2 December 2026); keyboard, ownership and provider-failure journeys are tested only on `apps/web` |

### 7.1 Groq reliability

Groq is the optional third step of the chain (IMD-223). It is tested offline with recorded responses; the live probe was intermittent: one reproduction valid and usable, a later probe HTTP 400 ([contract record](../progress/parts/IMD-223-groq-contract.md)). No reliable live Groq plan is claimed; when Groq fails, the traveller gets the labelled rule-based plan.

