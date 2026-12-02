# Sprint 8 (week 8): Release and demonstration

| Item | Value |
| --- | --- |
| Course document | 02 Sprint details ([index](../README.md)), IMD-221 |
| Owner | Jeel Fefar |
| Sources | TASK_REGISTER "Sprint 8", [Amendment A2 §12](../../spec/AMENDMENT_A2_ANY_CITY.md), the part records `IMP-72*`, `IMP-73*`, `IMP-80*` in [docs/progress/parts/](../../progress/parts/), [gates.md SG-8](../../progress/gates.md), [acceptance/any-city.md](../../acceptance/any-city.md), the source snapshot `7f43f4c` (29 November 2026, RUN-114B) |
| State | Refreshed on 29 November 2026; [Sprint 8 index](../../progress/sprint-8.md) exists; SG-7 is pre-close/not passed and SG-8 has not run. This refresh adds 0 points until gate closure. |
| Final refresh | RUN-138, 2 December 2026, `main` at `7b3658d`: [work merged 30 November to 2 December](#work-merged-30-november-to-2-december-run-123-to-run-137) and the sprint's required [final-state diagrams](#final-state-diagrams-run-138). Mermaid only: no rendered PNG, because `@mermaid-js/mermaid-cli` is not installed on the operator's machine and was not downloaded in this run |

## Goal

Gate card IMP-899 sets the goal: "Sprint 8 gate SG-8 is passed: the tagged release is running in production, the demo has been given or is ready with all backups, the final checklist CHK-01 to CHK-23 is closed or has recorded exceptions, and the submission is complete."

## Planned against done

### Planned Sprint 8 cards (task register, 16 points)

| Card | Title | Parts (points) | State at `7f43f4c` / remaining result |
| --- | --- | --- | --- |
| IMP-801 | Production deployment, smoke tests, release-candidate tag, demo script and backup video | Kirtan 4, Nidhi 1 | [Deploy preparation](../../progress/parts/IMP-801-deploy-prep.md) and [RUN-113 script/video plan](../../progress/parts/RUN-113-demo-script.md) merged; tagged production, smoke, measured rehearsals and recorded/uploaded video **pending staging window**. |
| IMP-802 | Fix severe defects found in rehearsal (regression-tested) | Junaid 2, Kirtan 1, Nidhi 1, Manasvi 1 | No recorded rehearsal-defect completion; triage, regression-backed fixes/workarounds and redeploy/smoke **pending staging window**. Earlier live fixes do not close this card. |
| IMP-803 | Pre-demo checklist | Malhar 1, Jeel 1 | [T-24 h / T-1 h / T-10 min template](../../progress/parts/RUN-113-pre-demo-checklist.md) merged; actual sign-offs, smoke, snapshot, sample plans and equipment/attendance checks **pending staging window**. |
| IMP-804 | Final report and presentation | Malhar 1, Jeel 1, Manya 1 | [Report drafts](../../progress/parts/IMP-804-report-data-architecture.md) and [updated slides](../../progress/parts/RUN-113-slides-s6-s10.md) exist; TC-397 review, final claims, team ratings/marks/signatures and timed talk **pending staging window**. |
| IMP-899 | Sprint 8 gate SG-8: release, demo and submission | Kirtan 1 | Not run; tagged production, final evidence/checklist/exceptions, completed backups and submission receipt **pending staging window**; [Sprint 8 index](../../progress/sprint-8.md). |

### Work added in the Sprint 8 week: any-city mode (IMD-210, IMD-215)

Amendment A2 added cards IMP-721 to IMP-733 at 0 points each, outside the contribution plan (A2 §12). Their branches carry the prefix `S7-` (for example `feat/S7-C1a-any-city-foundation`). Their commits on `main` are dated 23 to 25 November 2026. IMD-215 lifted the feature freeze for this work only, until 27 November 2026 23:59 IST.

| Card | Title | Part | Owner | Points | Status | Part record |
| --- | --- | --- | --- | --- | --- | --- |
| IMP-721 | Migration 0008: live destination columns | migration-sql | Malhar | 0 | on `main` (record present) | [IMP-721-migration-sql.md](../../progress/parts/IMP-721-migration-sql.md) |
| IMP-721 | Migration 0008: live destination columns | orm-tests | Jeel | 0 | on `main` (record present) | [IMP-721-orm-tests.md](../../progress/parts/IMP-721-orm-tests.md) |
| IMP-722 | Switch `any_city_mode`, settings and the any-city contract | whole-task | Het | 0 | on `main` (record present) | [IMP-722-whole-task.md](../../progress/parts/IMP-722-whole-task.md) |
| IMP-723 | Live-data providers: Nominatim, Overpass and MediaWiki clients, fakes, throttle and isolation | providers | Manal | 0 | on `main` (record present) | [IMP-723-providers.md](../../progress/parts/IMP-723-providers.md) |
| IMP-723 | Live-data providers: Nominatim, Overpass and MediaWiki clients, fakes, throttle and isolation | throttle-isolation | Junaid | 0 | on `main` (record present) | [IMP-723-throttle-isolation.md](../../progress/parts/IMP-723-throttle-isolation.md) |
| IMP-724 | Normaliser, country table and minimum-places gate | countries | Malhar | 0 | on `main` (record present) | [IMP-724-countries.md](../../progress/parts/IMP-724-countries.md) |
| IMP-724 | Normaliser, country table and minimum-places gate | normaliser | Jeel | 0 | on `main` (record present) | [IMP-724-normaliser.md](../../progress/parts/IMP-724-normaliser.md) |
| IMP-725 | Live import service, job runner, API-76 to API-79 and trip rule | jobs-cli | Manal | 0 | on `main` (record present) | [IMP-725-jobs-cli.md](../../progress/parts/IMP-725-jobs-cli.md) |
| IMP-725 | Live import service, job runner, API-76 to API-79 and trip rule | live-import-hardening | Manal | 0 | on `main` (record present) | [IMP-725-live-import-hardening.md](../../progress/parts/IMP-725-live-import-hardening.md) |
| IMP-725 | Live import service, job runner, API-76 to API-79 and trip rule | service-routes | Het | 0 | on `main` (record present) | [IMP-725-service-routes.md](../../progress/parts/IMP-725-service-routes.md) |
| IMP-726 | Live guide corpus from Wikivoyage and Wikipedia | attribution-api | Het | 0 | on `main` (record present) | [IMP-726-attribution-api.md](../../progress/parts/IMP-726-attribution-api.md) |
| IMP-726 | Live guide corpus from Wikivoyage and Wikipedia | live-embed-backfill | Nidhi | 0 | on `main` (record present) | [IMP-726-live-embed-backfill.md](../../progress/parts/IMP-726-live-embed-backfill.md) |
| IMP-726 | Live guide corpus from Wikivoyage and Wikipedia | whole-task | Nidhi | 0 | on `main` (record present) | [IMP-726-whole-task.md](../../progress/parts/IMP-726-whole-task.md) |
| IMP-727 | Prompt v4 and live-plan generation checks | whole-task | Manya | 0 | on `main` (record present) | [IMP-727-whole-task.md](../../progress/parts/IMP-727-whole-task.md) |
| IMP-728 | Web: city search, import progress and the switch | draft-destination | Manasvi | 0 | on `main` (record present) | [IMP-728-draft-destination.md](../../progress/parts/IMP-728-draft-destination.md) |
| IMP-728 | Web: city search, import progress and the switch | whole-task | Manasvi | 0 | on `main` (record present) | [IMP-728-whole-task.md](../../progress/parts/IMP-728-whole-task.md) |
| IMP-728 | Web: city search, import progress and the switch | wording | Manasvi | 0 | on `main` (record present) | [IMP-728-wording.md](../../progress/parts/IMP-728-wording.md) |
| IMP-729 | Web: tier label, source badges, unknown chips and attribution | live-attribution-coverage | Krrish | 0 | on `main` (record present) | [IMP-729-live-attribution-coverage.md](../../progress/parts/IMP-729-live-attribution-coverage.md) |
| IMP-729 | Web: tier label, source badges, unknown chips and attribution | whole-task | Krrish | 0 | on `main` (record present) | [IMP-729-whole-task.md](../../progress/parts/IMP-729-whole-task.md) |
| IMP-730 | E2E `@live`, the CI switch-ON job and the ON/OFF record | e2e-repeat-429 | Krrish | 0 | on `main` (record present) | [IMP-730-e2e-repeat-429.md](../../progress/parts/IMP-730-e2e-repeat-429.md) |
| IMP-730 | E2E `@live`, the CI switch-ON job and the ON/OFF record | whole-task | Krrish | 0 | on `main` (record present) | [IMP-730-whole-task.md](../../progress/parts/IMP-730-whole-task.md) |
| IMP-731 | Security: any-city authorization, injection corpus and etiquette review | whole-task | Junaid | 0 | on `main` (record present) | [IMP-731-whole-task.md](../../progress/parts/IMP-731-whole-task.md) |
| IMP-732 | Evaluation `trips/live-v1` | gemini-commands | Manya | 0 | on `main` (record present) | [IMP-732-gemini-commands.md](../../progress/parts/IMP-732-gemini-commands.md) |
| IMP-732 | Evaluation `trips/live-v1` | gemini-v4-result | Manya | 0 | on `main` (record present) | [IMP-732-gemini-v4-result.md](../../progress/parts/IMP-732-gemini-v4-result.md) |
| IMP-732 | Evaluation `trips/live-v1` | whole-task | Manya | 0 | on `main` (record present) | [IMP-732-whole-task.md](../../progress/parts/IMP-732-whole-task.md) |
| IMP-733 | Documents: acceptance record, guides, report addendum and environment | documents | Nidhi | 0 | on `main` (record present) | [IMP-733-documents.md](../../progress/parts/IMP-733-documents.md) |
| IMP-733 | Documents: acceptance record, guides, report addendum and environment | environment | Kirtan | 0 | on `main` (record present) | [IMP-733-environment.md](../../progress/parts/IMP-733-environment.md) |
| IMP-733 | Documents: acceptance record, guides, report addendum and environment | infra-templates-runbook | Kirtan | 0 | on `main` (record present) | [IMP-733-infra-templates-runbook.md](../../progress/parts/IMP-733-infra-templates-runbook.md) |
| IMP-733 | Documents: acceptance record, guides, report addendum and environment | rc-switch-readiness | Nidhi | 0 | on `main` (record present) | [IMP-733-rc-switch-readiness.md](../../progress/parts/IMP-733-rc-switch-readiness.md) |

The part records still show the status written when their pull requests were opened (`PR_OPEN candidate`). The records and the code they describe are on `main` at `7f43f4c`, so this table lists them as on `main`.

**Acceptance of any-city mode.** [acceptance/any-city.md](../../acceptance/any-city.md) lists ACC-20 to ACC-23 as **pending staging window**. The release switch state (CHK-26) is **pending staging window**. By IMD-220, production ships with the switch ON only if those checks pass on staging. Otherwise the final report says "built but disabled".

## Gate result

**SG-8: not run** at `7f43f4c`. SG-7 remains pre-close; no release tag or production
acceptance is created by this document. [IMP-899 and the execution guide](../../progress/sprint-8.md#gate-closure-work)
require the final checklist, AWS/tagged production, RAG/index evidence, smoke and backups.
All unrecorded results are **pending staging window**.

## Follow-ups merged through 29 November

- Gemini backup model (IMD-222) and the optional [Groq adapter/chain](../../progress/parts/IMD-223-groq-provider.md)
  (IMD-223), including migration `0009`, are implemented. Same schemas and generation caps apply;
  embeddings remain with Gemini. Live Groq success is **pending staging window**.
- [RUN-104](../../test-reports/live-local-2026-11-28.md) completed Jaipur/Udaipur/Mumbai;
  [RUN-107](../../test-reports/live-local-2026-11-28b.md) completed Jaipur/Pushkar/Kyoto after
  D1–D7 fixes. D4/D6 verification limits and the partial Kyoto index remain stated.
  N1–N4 follow-ups and their PRs are in the [progress chronology](../../progress/sprint-7.md#run-093run-113-integration-refresh).
- [N4 diagnosis](../../test-reports/n4-diagnosis-2026-11-29.md) found guides in the prompt but
  no guide IDs in model output. [V5](../../test-reports/prompt-v5-eval-2026-11-29.md) was not
  activated (IMD-224); v2 remains active.
- [RUN-112 readiness](../../test-reports/main-readiness-2026-11-29.md) and the
  [RUN-113 demo pack](../../demo/README.md) are recorded preparation, not a deployed gate pass.

The sequence/class additions below describe the merged provider code, not an exercised live
Groq failover. Existing import/provider diagrams are retained and extended where code changed.

## Sequence diagram: planning a trip in a live city (IMP-725, IMP-728, IMP-727)

```mermaid
sequenceDiagram
    participant B as Browser (TripWizard, CitySearch, ImportProgress)
    participant LR as places/live_router.py
    participant TR as trips/router.py
    participant GR as generation/router.py
    participant P as generation/pipeline.py
    participant GP as GeminiProvider
    participant GQ as GroqProvider (optional)
    B->>LR: GET /api/v1/destinations/search?q=Udaipur (API-76)
    LR-->>B: CitySearchOut
    B->>LR: POST /api/v1/destinations/resolve (API-77)
    LR-->>B: 202 or 200 LiveDestinationOut
    loop ImportProgress
        B->>LR: GET /api/v1/destinations/{id}/import (API-78)
    end
    LR-->>B: import completed
    B->>TR: POST /api/v1/trips with the live destination (API-07), currency from LiveDestinationOut
    B->>GR: POST /api/v1/trips/{trip_id}/generations (API-22)
    GR->>P: same pipeline as curated cities
    P->>GP: generate_itinerary(request), primary with retries
    opt Eligible primary failure and backup model configured
        GP->>GP: bounded backup-model call (IMD-222)
    end
    GP-->>P: output or provider error
    opt Provider error and Groq enabled, budget remaining
        P->>GQ: same prompt and io contract (IMD-223)
        GQ-->>P: output or provider error
    end
    alt Usable output after validation and bounded repair
        P->>P: deterministic recalculation and save
    else Remaining chain fails or output is unusable
        P->>P: labelled rule-based plan
    end
    P->>P: live places have no price and no hours: labelled unknown, never taken from the model
    B->>LR: GET /api/v1/destinations/{id} (API-79) for the attribution footer
```

![Rendered diagram: Sequence diagram: planning a trip in a live city (IMP-725, IMP-728, IMP-727)](img/sprint-8-sequence-1.png)

Udaipur is one of the demo cities named by IMD-220 (d).

## Class diagram: classes added in the Sprint 8 week

```mermaid
classDiagram
    class GeocodingProvider {
        <<interface, IMP-723>>
    }
    class PlacesProvider {
        <<interface, IMP-723>>
    }
    class GuideSourceProvider {
        <<interface, IMP-723>>
    }
    class NominatimGeocoder
    class OverpassPlaces
    class MediaWikiGuides
    class Throttle {
        <<IMP-723 livedata/throttle.py>>
    }
    class LiveProviders {
        <<IMP-723 livedata/factory.py>>
    }
    class Country {
        <<IMP-724 livedata/countries.py>>
    }
    class NormaliseResult {
        <<IMP-724 livedata/normalise.py>>
    }
    class LivePlace
    class CitySearchOut {
        <<IMP-725 places/live_schemas.py>>
    }
    class LiveDestinationOut
    class ImportState
    class DestinationDetailOut
    class Attribution
    class ResolveResult {
        <<IMP-725 places/live_service.py>>
    }
    class CannotImportError {
        <<IMP-725 places/live_import.py>>
    }
    class LiveGuideBuild {
        <<IMP-726 rag/live_guides.py>>
    }
    class LiveIndexReport {
        <<IMP-726 rag/service.py>>
    }
    GeocodingProvider <|.. NominatimGeocoder
    PlacesProvider <|.. OverpassPlaces
    GuideSourceProvider <|.. MediaWikiGuides
    LiveProviders --> GeocodingProvider
    LiveProviders --> PlacesProvider
    LiveProviders --> GuideSourceProvider
    NormaliseResult --> LivePlace
    LiveDestinationOut --> ImportState
    DestinationDetailOut --> Attribution
    class ModelProvider {
        <<interface>>
        +generate_itinerary(request)
        +embed_texts(texts)
    }
    class GeminiProvider
    class GroqProvider {
        <<IMD-223>>
        +generate_itinerary(request)
        +embed_texts(texts)
    }
    class provider_factory {
        <<module>>
        +get_provider()
        +get_groq_provider()
    }
    class generation_pipeline {
        <<module>>
        +try_groq()
    }
    ModelProvider <|.. GeminiProvider
    ModelProvider <|.. GroqProvider
    provider_factory ..> GeminiProvider
    provider_factory ..> GroqProvider
    generation_pipeline ..> provider_factory
    GroqProvider --> ModelProvider : embedding delegate
```

![Rendered diagram: Class diagram: classes added in the Sprint 8 week](img/sprint-8-class-1.png)

GeminiProvider/ModelProvider and the factory/pipeline modules are existing context;
GroqProvider is the new adapter. The optional chain is covered by the linked recorded tests.

Also in the Sprint 8 week:

- Migration `0008_live_destinations` (IMP-721) and `0009_groq_provider` (IMD-223).
- Prompt templates `itinerary_generate/v4` (IMP-727, inactive) and `/v5` (IMD-224). On 29 November v5 was inactive; it became the code default on 30 November after the RUN-111b live gate (IMD-224), with v2 kept for rollback.
- On the web side: `CitySearch`, `ImportProgress`, `TierBadge` and `LiveAttribution` (IMP-728, IMP-729), plus OpenStreetMap source badges in the existing `SourceBadge` (IMP-309).
- The E2E spec `live-city.spec.ts` (IMP-730).

## Integration runs RUN-097 to RUN-121 (25 to 30 November 2026)

Merged pull requests, from `gh pr list --state merged` (RUN-122A). RUN numbers without a row have no merged pull request.

| Date | PR | Run | Work |
| --- | --- | --- | --- |
| 28 Nov | #302, #303 | RUN-099, RUN-098 | Course documents A and B (IMD-221) |
| 28 Nov | #304, #305 | RUN-100, RUN-103 | Gemini backup model (IMD-222), AWS wiring, traceability A2 |
| 28 Nov | #306 | RUN-102 | Course slides, contribution document, submission ZIP builder |
| 28 Nov | #307 | RUN-104 | Local live any-city check: defects D1–D7 |
| 28 Nov | #308, #309, #310 | RUN-105C, RUN-105A, RUN-105B | D1–D7 fixes: embedding pacing, current ORS endpoint, Next.js upgrade, import retry, Overpass backoff, nearby suggestion |
| 28 Nov | #311 | RUN-108 | Groq second provider (IMD-223) |
| 28 Nov | #312 | RUN-107 | Live re-check after D1–D7: findings N1–N4 |
| 29 Nov | #313, #314, #315 | RUN-109A, RUN-109B, RUN-110B | N1–N4 fixes and the N4 live citation diagnosis |
| 29 Nov | #316, #317 | RUN-110A, RUN-111 | Deploy preparation; prompt v5 (not activated on 29 Nov) |
| 29 Nov | #318, #319 | RUN-113, RUN-112 | Demo pack; main readiness before staging |
| 29 Nov | #320, #321 | RUN-114A, RUN-114B | Tests force MOCK (N5); SG-7 pre-close, sprint records |
| 30 Nov | #322 | RUN-111b | Prompt v5 live gate met (3/3 Pushkar) and activated (IMD-224); Groq probe |
| 30 Nov | #323, #324 | RUN-117A, RUN-117B | Main E2E fix, v5 in templates, route-cache deadlock skip (#323); Groq schema fix (#324) |
| 30 Nov | #325 | RUN-119 | Team's final frontend added as `apps/demo-web` |
| 30 Nov | #326 | RUN-120A | Deploy switch `<ENV>_WEB_APP_DIR`; decision IMD-225 |
| 30 Nov | #327 | RUN-120B | `apps/demo-web` any-city screens, 18 unit tests, 5 E2E tests with axe, CI job |
| 30 Nov | #328 | RUN-121 | Live import no longer conflicts with a curated Wikivoyage guide source |

## Sequence diagram: the any-city flow through `apps/demo-web`

```mermaid
sequenceDiagram
    participant U as Traveller
    participant NT as trips/new (CitySearch, ImportProgress)
    participant GP as trips/[tripId]/generate
    participant IP as trips/[tripId]/itinerary
    participant RW as next.config.ts rewrite
    participant API as FastAPI /api/v1
    U->>NT: type in "Search any city, town or village", Enter
    NT->>RW: GET /api/v1/destinations/search?q= (API-76)
    RW->>API: same path at API_ORIGIN
    API-->>NT: results with "Curated" or "Live data" tier
    U->>NT: choose a live result
    NT->>API: POST /destinations/resolve {osm_ref} (API-77)
    API-->>NT: LiveDestination, import queued
    loop pollDelay 2, 3, 4, then 5 s until isTerminal
        NT->>API: GET /destinations/{id}/import (API-78)
        API-->>NT: status
    end
    NT-->>U: "Ready: N places from OpenStreetMap"
    U->>NT: When and who, Your vibe, Review, "Create & generate"
    NT->>API: POST /trips (API-07), PUT /trips/{id}/preferences
    NT->>GP: navigate
    GP->>API: POST /trips/{id}/generations (API-22)
    loop until completed or failed
        GP->>API: GET /generations/{gid} (API-23)
    end
    alt outcome fallback_rule_based
        GP-->>U: "The AI was unavailable, so a rule-based plan was made."
    else model or model_repaired
        GP-->>U: "Validated and saved."
    end
    GP->>IP: navigate
    IP->>API: GET /trips/{id}/itinerary (API-24), GET /destinations/{id} (API-79)
    IP-->>U: chip "AI plan • provider" or "Rule-based plan", "OpenStreetMap" badges, "Price unknown", Sources, "Data sources" footer
```

![Rendered diagram: Sequence diagram: the any-city flow through `apps/demo-web`](img/sprint-8-sequence-2.png)

Every request carries the Supabase bearer token from `lib/api.ts`. The CI job `demo-web` runs this flow against the MOCK API with `LIVE_DATA_PROVIDER=FAKE` (`e2e/any-city.spec.ts`).

## Work merged 30 November to 2 December (RUN-123 to RUN-137)

From `git log` on `main` between `e9424c9` and `7b3658d`. Each row names the decision or record that proves it.

| Date | Work | Proof |
| --- | --- | --- |
| 30 Nov | OpenStreetMap `fee` and `charge` tags as labelled live prices | IMD-227; `215176a` (budget), `1fc8d64` (demo-web) |
| 30 Nov | Overpass retry budget of 120 s, then a time-boxed backup endpoint | IMD-226; `18f65ef` |
| 30 Nov | demo-web unit tests, smoke E2E with axe, CI job `demo-web` | `c3c1678`, `eea68a3`, `a118b15` |
| 1 Dec | Full live system test on real keys (RUN-129), defects D-F1 to D-F7 | [live-final-2026-12-01.md](../../test-reports/live-final-2026-12-01.md) |
| 1 Dec | Fixes: a day with no activities is flagged and repaired; the rule-based planner fills every day; demo-web price wording, labels and contrast | `2d2567d`, `78eadc6`, `c3232f8`, `c9131cc`, `e7b9ecc`, `3977247` |
| 1 Dec | Re-check after the fixes (RUN-132): D-F1 to D-F7 fixed; Groq still fails the schema live | same report, section "Re-check after fixes (RUN-132)" |
| 2 Dec | The 11 Must requirement gaps of demo-web closed | `76205e4`; [12 §7](../12-not-implemented.md) |
| 2 Dec | Notable landmarks and lakes in live cities | IMD-229; `67fc3c8`, `48939cb`, `b8d9ba8` |
| 2 Dec | Place photos from Wikimedia Commons with credits; migration `0010_place_images` | IMD-230; `ddeb401`, `4b43ed4`, `520a7d1`, `f44e444`, `ecfecca`, `bc4775d` |
| 2 Dec | Landing destination cards start the any-city search; explore page axe fixes | `d5f9b29`, `0e94161`, `cad31bb`, `7b3658d` |

**Production release.** The repository has a production workflow (`.github/workflows/deploy-production.yml`) and its templates. It records no production deployment, release tag, production smoke or SG-8 result at `7b3658d`. The [Sprint 8 index](../../progress/sprint-8.md) and [gates.md](../../progress/gates.md) still say SG-8 "not run". So this document makes no claim that the release is live; that result is **not verified in repo**.

## Final-state diagrams (RUN-138)

The course asks for one sequence diagram and one class diagram per sprint. For Sprint 8 they show the work that was added last: place photos (IMD-230) and notability (IMD-229). The earlier diagrams in this file stay as the history of the Sprint 8 week. Every name is a real class, function or file at `7b3658d`.

### Sequence diagram: photos and notability, from import to the itinerary page

```mermaid
sequenceDiagram
    autonumber
    participant LJ as places/live_jobs.py _import
    participant NM as livedata/normalise.py
    participant PS as places/service.py
    participant PH as places/photos.py attach_photos
    participant WP as WikimediaPhotos (livedata/providers/wiki.py)
    participant PR as places/repository.py
    participant RT as generation/retrieval.py
    participant RK as generation/ranking.py
    participant IP as demo-web itinerary page
    LJ->>NM: normalise(elements): osm_wikidata, osm_wikipedia, named lakes as nature (IMD-229)
    LJ->>LJ: names in the raw Wikivoyage See/Do text → mentioned
    LJ->>PS: store_live_places(places, mentioned) (guide_mentioned stored)
    LJ->>PH: attach_photos(destination_id, photos)
    PH->>PR: photo_candidates(limit 60, missing_only)
    PH->>WP: fetch(wikipedia titles, wikidata ids), 30 s budget
    WP-->>PH: PhotoResult(images, found, dropped): CC0, PD, CC BY, CC BY-SA only
    PH->>PR: set_place_images(images)
    Note over PH,WP: a timeout or provider error is logged and skipped, the import still completes
    RT->>RT: live_notability(session, destination, candidates)
    RT->>RK: ranking.live_notability: wikidata +3, wikipedia +2, website +1, address +1, guide mention +3
    RT->>RK: build_context(notability), rank_shortlist
    RK-->>RT: shortlist led by min(2 × days, 8) reserved notable non-food places
    IP->>IP: GET /trips/{id}/itinerary (API-24): item.place.image
    IP-->>IP: PlacePhoto, and PhotoCredit "Photo: credit, licence · Wikimedia Commons"
```

![Rendered diagram: Sequence diagram: photos and notability, from import to the itinerary page](img/sprint-8-sequence-3.png)

A curated place has no stored OpenStreetMap link, so `photo_candidates` never returns it and it shows its category picture. Places imported before migration `0010` get links only from a forced re-import, then `python -m app.places.photos --destination <slug|id>` (IMD-230).

### Class diagram: photos and notability

```mermaid
classDiagram
    class PhotoProvider {
        <<interface livedata/providers/base.py>>
        +fetch(wikipedia, wikidata) PhotoResult
    }
    class WikimediaPhotos {
        +fetch(wikipedia, wikidata) PhotoResult
    }
    class FakePhotos {
        <<local and test only>>
        +fetch(wikipedia, wikidata) PhotoResult
    }
    class PhotoResult {
        +images dict
        +found int
        +dropped int
    }
    class PlaceImageData {
        <<livedata/providers/base.py PlaceImage>>
        +url str
        +credit str
        +license str
        +license_url str
        +source_url str
    }
    class LiveProviders {
        +photos PhotoProvider
    }
    class photos_module {
        <<module places/photos.py>>
        +PHOTO_LIMIT = 60
        +PHOTO_BUDGET_S = 30.0
        +attach_photos(destination_id, provider) PhotoCounts
        +main(argv)
    }
    class PhotoCounts {
        +candidates int
        +found int
        +kept int
        +dropped int
        +failed str
    }
    class places_repository {
        <<module places/repository.py>>
        +photo_candidates(session, destination_id, limit, missing_only)
        +set_place_images(session, images) int
    }
    class Place {
        <<ORM, migration 0010>>
        +osm_wikidata
        +osm_wikipedia
        +guide_mentioned
        +image_url
        +image_credit
        +image_license
        +image_license_url
        +image_source_url
    }
    class PlaceImageSchema {
        <<places/schemas.py PlaceImage>>
        +url
        +credit
        +license
        +license_url
        +source_url
        +from_row(row)
    }
    class ranking {
        <<module generation/ranking.py>>
        +live_notability(...) int
        +build_context(..., notability)
        +rank_shortlist(candidates, ctx) Shortlist
    }
    class place_photo_tsx {
        <<module demo-web components/place-photo.tsx>>
        +usableImage(image)
        +PlacePhoto()
        +PhotoCredit()
        +PhotoRow()
    }
    PhotoProvider <|.. WikimediaPhotos
    PhotoProvider <|.. FakePhotos
    PhotoProvider ..> PhotoResult
    PhotoResult --> PlaceImageData
    LiveProviders --> PhotoProvider
    photos_module ..> PhotoProvider
    photos_module ..> places_repository
    photos_module ..> PhotoCounts
    places_repository ..> Place
    PlaceImageSchema ..> Place : from_row
    ranking ..> Place : wikidata, wikipedia, guide_mentioned
    place_photo_tsx ..> PlaceImageSchema : JSON image
```

![Rendered diagram: Class diagram: photos and notability](img/sprint-8-class-2.png)

