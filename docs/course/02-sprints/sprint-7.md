# Sprint 7 (week 7): Quality and usability

| Item | Value |
| --- | --- |
| Course document | 02 Sprint details ([index](../README.md)), IMD-221 |
| Owner | Jeel Fefar |
| Sources | [Sprint 7 refresh](../../progress/sprint-7.md), [SG-7 pre-close](../../progress/gates.md#sg-7-end-of-week-7-release-candidate-and-extension-freeze-imp-799), RUN-114B as of 29 November 2026; snapshot `7f43f4c` |
| Final refresh | RUN-138, 2 December 2026, `main` at `7b3658d`: the sprint's required sequence and class diagrams are in [Final-state diagrams](#final-state-diagrams-run-138) at the end. Mermaid only: no rendered PNG, because `@mermaid-js/mermaid-cli` is not installed on the operator's machine and was not downloaded in this run. GitHub renders the Mermaid blocks |

## Goal

Gate card IMP-799 sets the goal: "Sprint 7 gate SG-7 is passed: a release candidate is tagged on a green main, acceptance scenarios ACC-01 to ACC-18 have been re-run on staging, no severity-1 defect is open, and every Sprint 1 to 7 task is done or listed open with an owner."

## Cards merged

| Card | Title | Part | Owner | Points | Status | Part record |
| --- | --- | --- | --- | --- | --- | --- |
| IMP-701 | End-to-end regression suite for all primary scenarios | whole-task | Krrish (lead) | 3 | merged (#287) | [IMP-701-whole-task.md](../../progress/parts/IMP-701-whole-task.md) |
| IMP-702 | Authorization and security test pass | authz-injection | Junaid (lead) | 2 | merged (#287) | [IMP-702-authz-injection.md](../../progress/parts/IMP-702-authz-injection.md) |
| IMP-702 | Authorization and security test pass | auth-fixes | Het | 2 | merged (#287) | [IMP-702-auth-fixes.md](../../progress/parts/IMP-702-auth-fixes.md) |
| IMP-702 | Authorization and security test pass | headers-secret-scan | Kirtan | 1 | merged (#287) | [IMP-702-headers-secret-scan.md](../../progress/parts/IMP-702-headers-secret-scan.md) |
| IMP-703 | Accessibility check on real devices and fixes | prepare | Krrish (lead) | 0 (3 pending) | merged (prepare only); **device and screen-reader sessions pending** (#289, #291) | [IMP-703-prepare.md](../../progress/parts/IMP-703-prepare.md) |
| IMP-704 | Usability session 2 and fixes of the top issues | — | Manasvi (lead), Junaid | 3 (pending) | **not started** (needs IMP-611 session 1) | none |
| IMP-705 | Final evaluation baseline and cost report | whole-task | Nidhi | 1 | merged (#289, #291) | [IMP-705-whole-task.md](../../progress/parts/IMP-705-whole-task.md) |
| IMP-706 | Stage 2 readiness package (documents only) | whole-task | Manya | 3 | merged; record PARTIAL (blueprint content to confirm) (#289) | [IMP-706-whole-task.md](../../progress/parts/IMP-706-whole-task.md) |
| IMP-707 | SRS, architecture, test plan, user guide and deployment guide | srs | Malhar (lead) | 2 | merged (#289) | [IMP-707-srs.md](../../progress/parts/IMP-707-srs.md) |
| IMP-707 | SRS, architecture, test plan, user guide and deployment guide | architecture-api | Manal | 1 | merged (#289) | [IMP-707-architecture-api.md](../../progress/parts/IMP-707-architecture-api.md) |
| IMP-707 | SRS, architecture, test plan, user guide and deployment guide | test-plan | Junaid | 1 | merged (#289) | [IMP-707-test-plan.md](../../progress/parts/IMP-707-test-plan.md) |
| IMP-707 | SRS, architecture, test plan, user guide and deployment guide | user-guide | Jeel | 1 | merged; record PARTIAL (16 screenshot placeholders, new-member trial open) (#289) | [IMP-707-user-guide.md](../../progress/parts/IMP-707-user-guide.md) |
| IMP-707 | SRS, architecture, test plan, user guide and deployment guide | deployment-guide | Kirtan | 1 | merged; record PARTIAL (AWS and Supabase steps and clean-account trial open) (#289) | [IMP-707-deployment-guide.md](../../progress/parts/IMP-707-deployment-guide.md) |
| IMP-708 | Natural-language trip intake with confirmation | — | Nidhi (lead), Manya, Manal, Manasvi | 8 | **cut** (IMD-65); `nl_intake` not built | none |
| IMP-709 | "Why this plan" explanations for each day | — | Nidhi (lead), Het, Manya | 5 | **cut** (IMD-65); `day_explain` not built | none |
| IMP-710 | Rain-aware day swapping with the Open-Meteo forecast | — | Manal (lead), Malhar, Krrish | 7 | **cut** (IMD-65); `rain_swap` not built | none |
| IMP-711 | "Today" companion view for trip days | — | Manasvi (lead), Het | 3 | **cut** (IMD-65); `today_view` not built | none |
| IMP-712 | Budget-fit suggestions when a plan is over budget | — | Junaid (lead), Jeel, Krrish | 7 | **cut** (IMD-65); `budget_fit` not built | none |
| IMP-713 | Destination and place context cards from Wikivoyage and Wikipedia | — | Malhar (lead), Jeel, Kirtan | 6 | **cut** (IMD-65); `context_cards` not built | none |
| IMP-799 | Sprint 7 gate SG-7: release candidate | whole-task | Kirtan | 2 (pending) | **pre-close**: not passed; 0 new points until gate closure | [IMP-799-whole-task.md](../../progress/parts/IMP-799-whole-task.md) |

IMP-708 to IMP-713 are extensions, cut by IMD-65; none was built. IMP-704 (usability session 2) has not started.

**Points (from the sprint index).** Sprint 7 plans 62 points on 14 cards. IMP-708 to IMP-713 (36 points) are cut, so 26 points are in scope. 18 points over 11 parts on 5 cards are merged: IMP-701 3, IMP-702 5, IMP-705 1, IMP-706 3 and IMP-707 6. Pending: IMP-703 (3), IMP-704 (3) and the gate card IMP-799 (2, provisional).

## Gate result

**SG-7: pre-close, not passed** (RUN-114B, 29 November 2026, snapshot `7f43f4c`).
No release tag is created. The [29 criterion results](../../progress/gates.md#sg-7-pre-close-criteria)
separate recorded passes, missing artefacts and unverified environment checks.

- [RUN-112](../../test-reports/main-readiness-2026-11-29.md) records main readiness, web build,
  migration `0009`, packaging and green CI/E2E at application-equivalent `dcf18e1`. Its initial
  three API test failures, explicit-MOCK rerun and off-main hostname scan finding are retained.
- [RUN-104](../../test-reports/live-local-2026-11-28.md) and
  [RUN-107](../../test-reports/live-local-2026-11-28b.md) are local live checks, not staging acceptance.
  [N4](../../test-reports/n4-diagnosis-2026-11-29.md) traced guide omission to model output;
  [v5](../../test-reports/prompt-v5-eval-2026-11-29.md) did not meet its live gate and v2 stays active.
- ACC-01–ACC-23, deploy/smoke/live smoke, TC-491 and G12: **pending staging window**.
- IMP-703 device/screen-reader sessions, IMP-611/704 usability, IMP-707 trials, IMP-114 interviews
  and IMP-603/PD-AC-1: **pending staging window**. Automated axe is supporting evidence only.

The [RUN-093–RUN-113 chronology](../../progress/sprint-7.md#run-093run-113-integration-refresh)
links PRs, part records and IMD-219–IMD-224. This zero-point compilation leaves the original
merged allocations distinct from human/staging completion. Sprint 7's evaluation and class
structure below is retained; the provider additions are shown in [Sprint 8](sprint-8.md).

## Sequence diagram: final evaluation run (IMP-705, IMD-213)

`make eval PROVIDER=<provider> DATASET=<version>` runs `python -m app.evaluation.run`. With `--provider RULE_BASED` the harness runs the rule-based planner instead of a model (IMD-213).

```mermaid
sequenceDiagram
    participant CLI as make eval
    participant RUN as evaluation/run.py main
    participant MF as evaluation/manifest.py
    participant F as ai/factory.py
    participant PL as Planner (ModelProvider or RuleBasedPlanner)
    participant MT as evaluation/metrics.py
    CLI->>RUN: --provider, --dataset, --repeats
    RUN->>MF: load_dataset (hash checked against manifest.json)
    alt provider is a model
        RUN->>F: get_provider(ai_provider)
    else RULE_BASED
        RUN->>RUN: RuleBasedPlanner()
    end
    loop each case and repeat
        RUN->>PL: score_case: generate_itinerary(request)
        PL-->>RUN: output and score
    end
    RUN->>MT: compute(scores)
    RUN->>MF: build(record), write run.json (an incomplete run writes nothing)
    RUN->>RUN: report(record) to eval/reports/
```

![Rendered diagram: Sequence diagram: final evaluation run (IMP-705, IMD-213)](img/sprint-7-sequence-1.png)

## Class diagram: classes added in Sprint 7

The feature freeze (IMD-201) was in force, so Sprint 7 added few classes. Most of its work was tests and documents.

```mermaid
classDiagram
    class Planner {
        <<interface, IMD-213 evaluation/run.py>>
        +generate_itinerary(request)
    }
    class RuleBasedPlanner {
        <<IMD-213>>
        +generate_itinerary(request)
    }
    class ModelProvider {
        <<interface>>
    }
    class fallback_planner {
        <<module>>
        +plan_rule_based()
    }
    class TokenVerifier {
        +verify(token)
    }
    note for TokenVerifier "IMP-702: iss must equal SUPABASE_URL/auth/v1 (IMD-204)"
    Planner <|.. RuleBasedPlanner
    Planner <|.. ModelProvider : structurally
    RuleBasedPlanner ..> fallback_planner
```

![Rendered diagram: Class diagram: classes added in Sprint 7](img/sprint-7-class-1.png)

Sprint 7 also added:

- The E2E regression suite in `apps/web/e2e/` (IMP-701).
- The authorization and security pass, which added the token issuer check of IMD-204 to `auth/tokens.py` (IMP-702).
- The Stage 2 readiness package in `docs/stage2/` (IMP-706).
- The SRS, architecture, test plan, user guide and deployment guide (IMP-707).

## Final-state diagrams (RUN-138)

The course asks for one sequence diagram and one class diagram per sprint. In the final product, the Sprint 7 week's work that is still in use is any-city import (A2), its RAG indexing (A1 with A2 §6.2) and the final frontend `apps/demo-web` (IMD-225). These two diagrams show that work as it is at `7b3658d`. The evaluation diagrams above remain as the history of IMP-705.

Every name below is a real class, function or file in `apps/api/app/` or `apps/demo-web/` at `7b3658d`.

### Sequence diagram: a live city import with RAG indexing, from `apps/demo-web`

```mermaid
sequenceDiagram
    autonumber
    participant IP as demo-web ImportProgress (components/anycity.tsx)
    participant LR as places/live_router.py
    participant LS as places/live_service.py
    participant LJ as places/live_jobs.py run_import / _import
    participant OV as GuardedPlaces → OverpassPlaces
    participant NM as livedata/normalise.py
    participant PS as places/service.py
    participant RS as rag/service.py
    participant MW as GuardedGuides → MediaWikiGuides
    participant MP as ModelProvider.embed_texts (Gemini)
    IP->>LR: POST /api/v1/destinations/resolve {osm_ref} (API-77)
    LR->>LS: resolve()
    LS->>LJ: submit(destination_id)
    LR-->>IP: 202 LiveDestinationOut (import_status queued)
    LJ->>PS: claim (queued → running)
    LJ->>OV: fetch(bbox), retries then backup endpoint (IMD-226)
    OV-->>LJ: list of OsmElement
    LJ->>NM: normalise(elements), evaluate_gate(min_usable = LIVE_MIN_USABLE_PLACES)
    alt gate not passed
        LJ->>OV: largest_city_near (nearby city)
        LJ->>PS: record_live_insufficient_data(nearby_city)
    else gate passed
        LJ->>RS: fetch_live_guides(guides, destination)
        RS->>MW: fetch(name, lat, lon)
        MW-->>RS: list of WikiSection (Wikivoyage, Wikipedia)
        LJ->>PS: store_live_places (one transaction)
        LJ->>RS: index_live_destination (rag_documents, rag_chunks)
        LJ->>RS: embed_destinations(budget_s) through _embed
        RS->>MP: embed_texts(chunks), paced, a quota error pauses (N3)
        LJ->>PS: complete_live_import (is_active true, imported_at after embedding)
    end
    loop pollDelay 2, 3, 4, then 5 s until isTerminal
        IP->>LR: GET /api/v1/destinations/{id}/import (API-78)
        LR-->>IP: ImportState (queued, running, completed, insufficient_data or failed)
    end
    IP-->>IP: importView: "Ready: N places from OpenStreetMap" or the nearby-city choice
```

![Rendered diagram: Sequence diagram: a live city import with RAG indexing, from `apps/demo-web`](img/sprint-7-sequence-2.png)

Chunks that were not embedded within the budget stay queued. `live_jobs.reembed_queued` embeds them in a later round (D3). Until then, retrieval for that city falls back to lexical ranking (FR-137 AC3).

### Class diagram: any-city, RAG and the final frontend

```mermaid
classDiagram
    class GeocodingProvider {
        <<interface>>
        +search(q) list~GeoCandidate~
        +lookup(osm_ref) GeoPlace
    }
    class PlacesProvider {
        <<interface>>
        +fetch(bbox) list~OsmElement~
        +largest_city_near(lat, lon, radius_km) str
    }
    class GuideSourceProvider {
        <<interface>>
        +fetch(name, lat, lon) list~WikiSection~
    }
    class NominatimGeocoder
    class OverpassPlaces
    class MediaWikiGuides
    class GuardedPlaces {
        +fetch(bbox)
        +largest_city_near(lat, lon, radius_km)
    }
    class Throttle {
        +slot()
    }
    class LiveProviders {
        +geocoder GeocodingProvider
        +places PlacesProvider
        +guides GuideSourceProvider
        +photos PhotoProvider
    }
    class live_jobs {
        <<module places/live_jobs.py>>
        +submit(destination_id)
        +run_import()
        +reembed_queued()
        +reap_imports_forever()
    }
    class rag_service {
        <<module rag/service.py>>
        +fetch_live_guides()
        +index_live_destination() LiveIndexReport
        +embed_destinations() IndexReport
        +embed_queued() IndexReport
        +retrieve(ctx) RetrievalResult
    }
    class LiveGuideBuild {
        <<rag/live_guides.py>>
    }
    class LiveIndexReport
    class IndexReport
    class RetrievalResult
    class ModelProvider {
        <<interface>>
        +generate_itinerary(request) ProviderResult
        +embed_texts(texts, purpose) EmbeddingResult
    }
    class anycity_tsx {
        <<module demo-web components/anycity.tsx>>
        +CitySearch()
        +ImportProgress()
        +SourceBadge()
        +PriceUnknown()
        +LiveAttribution()
        +Citations()
    }
    class import_progress_ts {
        <<module demo-web lib/import-progress.ts>>
        +pollDelay(attempt)
        +isTerminal(status)
        +importView(live)
    }
    class api_ts {
        <<module demo-web lib/api.ts>>
        +api
        +formatApiError(err)
    }
    GeocodingProvider <|.. NominatimGeocoder
    PlacesProvider <|.. OverpassPlaces
    PlacesProvider <|.. GuardedPlaces
    GuideSourceProvider <|.. MediaWikiGuides
    GuardedPlaces --> PlacesProvider : inner
    GuardedPlaces --> Throttle
    LiveProviders --> GeocodingProvider
    LiveProviders --> PlacesProvider
    LiveProviders --> GuideSourceProvider
    live_jobs ..> LiveProviders
    live_jobs ..> rag_service
    rag_service ..> LiveGuideBuild
    rag_service ..> ModelProvider : embed_texts
    rag_service ..> LiveIndexReport
    rag_service ..> IndexReport
    rag_service ..> RetrievalResult
    anycity_tsx ..> import_progress_ts
    anycity_tsx ..> api_ts
```

![Rendered diagram: Class diagram: any-city, RAG and the final frontend](img/sprint-7-class-2.png)

`GuardedGeocoder` and `GuardedGuides` wrap their providers in the same way as `GuardedPlaces` (`livedata/throttle.py`); they are left out of the drawing to keep it readable. The photo provider of `LiveProviders` is drawn in [Sprint 8](sprint-8.md#final-state-diagrams-run-138).

