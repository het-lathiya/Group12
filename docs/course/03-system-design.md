# 03 System design

| Item | Value |
| --- | --- |
| Course document | 03 of the IT314 set ([index](README.md)), IMD-221 |
| Owner | Malhar Mer (RUN-138 final refresh); first written by Het Lathiya |
| Scope | The combined architecture of Sprints 1 to 8: the MVP (specification v1.3), AWS hosting and RAG (Amendment A1) and any-city mode (Amendment A2) |
| Final refresh | RUN-138, 2 December 2026, `main` at `7b3658d`: migrations to `0010`, the Overpass backup endpoint (IMD-226), Wikimedia Commons photos (IMD-230), notability (IMD-229), the AI chain (IMD-222, IMD-223) and `apps/demo-web` as the final web tier (IMD-225). §10 summarises the final state |
| Built from | `main` at `77e52ba`: `apps/api/app/`, `apps/web/`, `apps/api/migrations/sql/`, `infra/aws/services/*.tmpl`, `.github/workflows/`, and [docs/architecture.md](../architecture.md), which gives the deployment, RAG and ER details |

## 1. Overview

The system is a modular monolith with two deployable containers:

- **Web**: a Next.js App Router application. The final deployed frontend is `apps/demo-web` (IMD-225, the team's design); `apps/web` is kept as the tested reference. The deploy workflows build the directory named by `<ENV>_WEB_APP_DIR` (default `apps/web`). Either app serves pages, holds no secret and never computes prices, totals, times or travel gaps (the project rules §4 rule 5). §9 describes the `apps/demo-web` tier.
- **API**: a FastAPI application in `apps/api`. It is the only component that reaches the database, the AI provider, routing and the live-data providers.

Supabase Auth is used for sign-in only (IMD-100, IMD-101). Data lives in PostgreSQL 16 with pgvector: Amazon RDS in staging and production, and the Supabase CLI stack locally (IMD-115).

## 2. Component and deployment diagram

```mermaid
flowchart LR
    user([Traveller's browser])
    subgraph aws["AWS ap-south-1 (A1 §3, §4)"]
        alb[Shared HTTPS load balancer]
        subgraph ecs[ECS Express Mode on Fargate]
            web["Web container<br/>Next.js standalone, port 3000"]
            api["API container<br/>FastAPI, port 8000"]
            rel["Release task<br/>scripts/release.sh"]
        end
        rds[("Amazon RDS PostgreSQL 16<br/>+ pgvector<br/>travel_staging / travel_production")]
        ssm[(SSM Parameter Store<br/>DATABASE_URL, GEMINI_API_KEY, GROQ_API_KEY, ORS_API_KEY)]
        ecr[(ECR group12-api, group12-web)]
        cw[CloudWatch Logs]
    end
    auth[Supabase Auth<br/>sign-in only]
    subgraph ai["AI provider layer (app/ai)"]
        mp{{ModelProvider}}
        gem[GeminiProvider<br/>generation + embeddings<br/>primary, then GEMINI_FALLBACK_MODEL_ID]
        groq[GroqProvider<br/>optional second provider]
        mock[MockProvider]
        ft[FineTunedProvider<br/>Stage 1 stub]
    end
    rb[Rule-based fallback<br/>generation/fallback_planner.py]
    ors[OpenRouteService<br/>api.heigit.org]
    subgraph live["Live data, switch any_city_mode (A2)"]
        nom[Nominatim]
        ovp[Overpass API<br/>overpass-api.de, then backup<br/>overpass.private.coffee, IMD-226]
        mw[MediaWiki<br/>Wikivoyage, Wikipedia]
        cmn[Wikimedia Commons<br/>place photos, IMD-230]
    end
    tiles[OpenFreeMap tiles<br/>MapLibre GL in both web apps]
    gh[GitHub Actions<br/>OIDC deploy role]

    user --> alb
    alb --> web
    alb --> api
    user -->|sign-in, session| auth
    user -->|map tiles| tiles
    api -->|JWKS| auth
    api -->|SQL over TLS| rds
    api --> mp
    mp --- gem
    mp --- mock
    mp --- ft
    mp --- groq
    api --> rb
    api -->|routing/client.py| ors
    api -->|app/livedata| nom
    api --> ovp
    api --> mw
    api --> cmn
    user -->|photo thumbnails| cmn
    ssm -.->|secrets references| api
    ssm -.-> rel
    rel -->|migrate, seed, rag index| rds
    gh --> ecr
    gh -->|run-task, update service| ecs
    ecr --> web
    ecr --> api
    web --> cw
    api --> cw
```

![Rendered diagram: 2. Component and deployment diagram](img/03-system-design-flowchart-1.png)

| Component | Code or resource | Notes |
| --- | --- | --- |
| Web (final, IMD-225) | `apps/demo-web/app/`, `apps/demo-web/components/`, `apps/demo-web/lib/api.ts` (typed `fetch` client); built when `<ENV>_WEB_APP_DIR=apps/demo-web` | Same-origin `/api/*` and `/health/*` rewritten to `API_ORIGIN` (`next.config.ts`); only `NEXT_PUBLIC_*` values reach the browser |
| Web (reference) | `apps/web/app/`, `apps/web/components/`, `apps/web/lib/api/client.ts` (openapi-fetch over the generated `schema.d.ts`) | Default when the variable is unset; rollback target |
| API | `apps/api/app/main.py` `create_app()`; routers mounted under `/api/v1` with the `current_user` dependency | `/health` (API-01) and `/health/ready` (API-02) are outside the prefix |
| Database | Migrations `0001_helpers` to `0010_place_images` in `apps/api/migrations/sql/` | 17 tables. `0008` adds live columns to `destinations` (A2 §4), `0009` allows `GROQ` on `ai_generations` (IMD-223), and `0010` adds the OSM link, `guide_mentioned` and photo columns to `places` (IMD-229, IMD-230). No later migration adds a table |
| Auth | `app/auth/tokens.py` `TokenVerifier`, `app/auth/deps.py` `current_user` | JWKS on hosted Supabase (IMD-123); the user ID comes only from the verified token |
| AI provider | `app/ai/providers/base.py` `ModelProvider`; `app/ai/factory.py` `get_provider` picks `GEMINI`, `MOCK` or `FINETUNED_MODEL` from `AI_PROVIDER`; `get_groq_provider` builds the optional `GroqProvider` (`app/ai/providers/groq.py`) | `google-genai` is imported only in `gemini.py`. Generation order: Gemini primary → Gemini fallback model (IMD-222, inside `GeminiProvider`, once after a 429 or 503) → Groq (IMD-223, `pipeline.try_groq`, after Gemini ends unavailable, rate-limited, quota-exhausted or timed out) → labelled rule-based plan. Either Groq value unset turns Groq off. Embeddings stay Gemini only |
| Rule-based fallback | `app/generation/fallback_planner.py` `plan_rule_based` | Used when the model fails or its answer stays unusable (§8 of the specification) |
| Routing | `app/routing/service.py` `RoutingService`, `app/routing/client.py` `OrsClient`, `app/routing/estimate.py` | Host `api.heigit.org/openrouteservice` (the old `api.openrouteservice.org` was retired on 24 November 2026); route cache in `route_cache`; distance estimate when ORS is down |
| Live data (A2) | `app/livedata/` (MOD-B19): `NominatimGeocoder`, `OverpassPlaces`, `MediaWikiGuides`, `WikimediaPhotos`, fakes, `throttle.py` | Mounted only when the switch `any_city_mode` is ON (`main.py`); `LIVE_DATA_PROVIDER` is `FAKE` or `LIVE`. Overpass retries the main endpoint for up to `OVERPASS_RETRY_BUDGET_S` (120 s), then tries each `OVERPASS_FALLBACK_URLS` entry once (IMD-226). Photos come only from Commons hosts, with `WIKI_USER_AGENT`, in a 30 s budget per import (IMD-230) |
| Hosting | `infra/aws/` (run only by the AWS account owner), `.github/workflows/deploy-staging.yml`, `deploy-production.yml` | Release task runs `sh scripts/release.sh` before any service update |

The detailed AWS resource table, environment table and deploy sequence are in [architecture.md §2](../architecture.md).

## 3. Layers and rules

Every backend module follows routers → services → domain and repositories → clients and adapters (the project rules §4). `make imports` enforces it with the contracts in `apps/api/.importlinter`.

| Layer | Example files | Rule |
| --- | --- | --- |
| Router | `trips/router.py`, `itinerary/router.py`, `places/live_router.py` | No business rules and no SQL |
| Service | `trips/service.py`, `generation/pipeline.py`, `places/live_service.py` | Transactions and orchestration |
| Domain (pure) | `trips/domain.py`, `generation/ranking.py`, `budget/engine.py`, `validation/rules.py`, `livedata/normalise.py` | No I/O, no FastAPI, SQLAlchemy, HTTP client or SDK |
| Repository | `*/repository.py`, `db/models/` | Every owned query takes `user_id` |
| Client or adapter | `ai/providers/*`, `routing/client.py`, `livedata/providers/*` | Imported only through their factory or owning service |

Other rules: one writer per table; a resource owned by someone else answers 404 `NOT_FOUND`, never 403; vector queries live only in `app/rag/repository.py`.

## 4. Module map

Modules may call only modules of a lower rank (specification §3.9, A1 §8.1, A2 §8).

| Rank | Module | Folder | Writes |
| --- | --- | --- | --- |
| 0 | MOD-B01 core, MOD-D01 db, shared schemas | `app/core`, `app/db`, `app/schemas` | none |
| 1 | MOD-B02 auth | `app/auth` | `profiles` |
| 1 | MOD-B04 places (curated and live) | `app/places` | `destinations`, `data_sources`, `places`, `place_opening_hours` |
| 1 | MOD-B05 AI provider | `app/ai` | none |
| 1 | MOD-B10 routing | `app/routing` | `route_cache` |
| 1 | MOD-B19 live data (A2) | `app/livedata` | none (MOD-B04 and MOD-B18 store what it returns) |
| 2 | MOD-B03 trips | `app/trips` | `trips` (except `plan_revision`), `trip_preferences`, `trip_places` |
| 2 | MOD-B18 RAG | `app/rag` | `rag_documents`, `rag_chunks` |
| 3 | MOD-B08 itinerary | `app/itinerary` | `itinerary_days`, `itinerary_items`, `itinerary_warnings`, `itinerary_versions`, `trips.plan_revision` |
| 4 | MOD-B09 budget | `app/budget` | `budget_settings` |
| 4 | MOD-B07 validation | `app/validation` | none (findings written through MOD-B08) |
| 5 | MOD-B06 generation | `app/generation` | `ai_generations` |
| 6 | MOD-B15 evaluation | `app/evaluation` | files under `eval/` only |

The extension modules prep, weather and context are cut (IMD-65); `app/` has no such folders.

```mermaid
flowchart TB
    gen[generation] --> val[validation]
    gen --> bud[budget]
    gen --> iti[itinerary]
    gen --> rag[rag]
    gen --> ai[ai]
    gen --> routing[routing]
    val --> iti
    bud --> iti
    iti --> trips[trips]
    iti --> routing
    trips --> places[places]
    trips --> auth[auth]
    rag --> places
    rag --> ai
    places -->|live import| livedata[livedata]
    places -->|live import indexes| rag
    evaln[evaluation] --> gen
    evaln --> rag
```

![Rendered diagram: 4. Module map](img/03-system-design-flowchart-2.png)

Arrows point to the callee. The live import in `places/live_jobs.py` calls `rag.service.index_live_destination` to index live guides (A2 §6.2 step 5).

## 5. Data flow of one generation

Generation is an asynchronous in-process job (IMD-12). API-22 creates one `ai_generations` row and answers 202; the browser polls API-23. `generation/jobs.py` runs the job with a 120 s timeout (`PIPELINE_TIMEOUT_S`) and a reaper that fails jobs older than 150 s (`STALE_AFTER`).

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (generate page)
    participant GR as generation/router.py
    participant GS as generation/service.py
    participant J as generation/jobs.py
    participant P as generation/pipeline.py
    participant RB as request_builder.py + retrieval.py
    participant RS as rag/service.py
    participant MP as ModelProvider
    participant V as validation (output_check, validator, repair)
    participant IS as itinerary/service.py
    participant DB as PostgreSQL
    B->>GR: POST /api/v1/trips/{trip_id}/generations (API-22)
    GR->>GS: start_generation(user_id, trip_id)
    GS->>DB: check_daily_cap, find_active_for_trip, create_queued
    GS->>J: submit(job)
    GR-->>B: 202 GenerationOut (status queued)
    loop every few seconds
        B->>GR: GET /api/v1/generations/{id} (API-23)
        GR-->>B: status, outcome, retrieval_mode
    end
    J->>P: run(job)
    P->>DB: mark_running
    P->>RB: retrieve_candidates, ranked_shortlist
    RB->>RS: retrieve (query embedded once)
    RS->>MP: embed_texts(purpose query)
    RS-->>RB: place similarities, guide passages (or lexical_fallback)
    RB-->>P: gr-2 request with context_passages
    P->>MP: generate_itinerary(request)
    alt Gemini primary, or its fallback model after a 429 or 503, answers
        MP-->>P: ProviderResult (io-2)
    else Gemini unavailable, rate-limited, quota-exhausted or timed out, Groq configured
        P->>P: try_groq: GroqProvider.generate_itinerary (same prompt, remaining allowance)
    else no usable answer after one repair
        P->>P: run_fallback: plan_rule_based (labelled)
    end
    P->>DB: mark_validating
    P->>V: check_output, recalculate times and costs, validate
    opt error findings remain
        P->>DB: mark_repairing
        P->>V: repair (deterministic), at most one repair_call
    end
    P->>IS: save_generated_plan (one transaction)
    IS->>DB: days, items with source_chunk_ids, warnings, version, plan_revision + 1
    P->>DB: complete(outcome model, model_repaired or fallback_rule_based)
    B->>GR: GET /api/v1/trips/{trip_id}/itinerary (API-24)
```

![Rendered diagram: 5. Data flow of one generation](img/03-system-design-sequence-1.png)

The twelve pipeline steps and the RAG retrieval rules are tabled in [architecture.md §6 and §7](../architecture.md). Quota and configuration errors end in `failed`, and the page offers a rule-based plan.

## 6. Data flow of a live city import (any-city mode, A2)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (trip wizard, CitySearch)
    participant LR as places/live_router.py
    participant LS as places/live_service.py
    participant LJ as places/live_jobs.py
    participant LD as app/livedata (Guarded*, normalise)
    participant PS as places/service.py
    participant RS as rag/service.py
    B->>LR: GET /api/v1/destinations/search?q= (API-76)
    LR->>LS: search(q)
    LS->>LD: GeocodingProvider.search (cached, 1 request per second)
    LR-->>B: CitySearchOut (up to 8 settlements)
    B->>LR: POST /api/v1/destinations/resolve {osm_ref} (API-77)
    LR->>LS: resolve
    LS->>LJ: submit(run_import)
    LR-->>B: 202 LiveDestinationOut (import queued)
    LJ->>PS: claim_live_import (queued -> running)
    LJ->>LD: PlacesProvider.fetch(bbox), normalise, evaluate_gate
    alt fewer than LIVE_MIN_USABLE_PLACES
        LJ->>PS: record_live_insufficient_data (nearby_city)
    else gate passed
        LJ->>RS: fetch_live_guides (MediaWiki)
        LJ->>PS: store_live_places with guide_mentioned (one transaction)
        LJ->>RS: index_live_destination (guide documents and chunks)
        LJ->>LJ: attach_photos (Wikimedia Commons, 30 s budget, never fatal)
        LJ->>RS: embed_destinations (paced, the rest stays queued)
        LJ->>PS: complete_live_import (is_active true)
    end
    loop until completed, insufficient_data or failed
        B->>LR: GET /api/v1/destinations/{id}/import (API-78)
    end
```

![Rendered diagram: 6. Data flow of a live city import (any-city mode, A2)](img/03-system-design-sequence-2.png)

## 7. Cross-cutting concerns

| Concern | Where | Rule |
| --- | --- | --- |
| Errors | `app/core/errors.py` `DomainError` subclasses, `error_response` | One error envelope for every error (specification §6.3) |
| Request IDs and logs | `app/core/request_id.py` `RequestIdMiddleware`; `app/core/logging.py` `RedactionFilter`, `JsonFormatter` | No key, token, prompt body or personal data in logs |
| Rate limits and caps | `app/core/rate_limit.py` `SlidingWindowLimiter`, `expensive_request`; `generation/service.py` `check_daily_cap` | 429 `RATE_LIMITED` or `AI_QUOTA_REACHED` |
| Switches | `app/core/flags.py` `is_enabled`, `FEATURES_DISABLED` | `any_city_mode` is ON only with `!any_city_mode` listed (A2 §3.1) |
| Settings | `app/core/config.py` `Settings`, `check_settings` | Staging and production refuse to start with a missing `GEMINI_*` value, with MOCK in production, or with `LIVE_DATA_PROVIDER=FAKE` while any-city mode is ON |
| Breakers | `app/ai/breaker.py` `CircuitBreaker` | Used by the Gemini adapter and by the Nominatim and Overpass guards in `livedata/throttle.py` |

## 8. Where the built system differs from the design

[architecture.md §11](../architecture.md) lists 13 differences between the documented design and the built system, A-01 to A-13. Any-city mode adds one fact. Whether production runs with the switch ON is decided at IMP-801 by the IMD-220 conditions. That result is still not recorded at `7b3658d`: the repository holds no production deployment record, so the production switch state and the production web directory are **not verified in repo**.

## 9. Web tier: the final frontend `apps/demo-web` (IMD-225)

`apps/demo-web` is a Next.js 16 App Router app (React 19, Tailwind CSS 4, `motion`, `@supabase/supabase-js`). It calls the same API as `apps/web` and adds no endpoint. The browser only calls same-origin `/api/v1/...`; `next.config.ts` rewrites `/api/*` and `/health/*` to `API_ORIGIN`, so the API's `ALLOWED_ORIGINS` is unchanged. Trip pages read the trip id from the address bar (`lib/session.tsx` `useTripId`).

```mermaid
flowchart LR
    subgraph pages["app/ (routes)"]
        landing["/ landing"]
        signin["/sign-in, /sign-up"]
        dash["(app)/dashboard"]
        prof["(app)/profile"]
        newtrip["(app)/trips/new"]
        subgraph trip["(app)/trips/[tripId]/"]
            gen[generate]
            itin[itinerary]
            exp[explore]
            edit[edit]
            costs[costs]
            vers[versions]
            summ[summary]
        end
    end
    subgraph comps["components/"]
        shell["shell.tsx<br/>AuthGate, TripShell"]
        auth["auth.tsx"]
        anycity["anycity.tsx<br/>CitySearch, ImportProgress,<br/>SourceBadge, PriceUnknown,<br/>LiveAttribution, Citations"]
        photo["place-photo.tsx<br/>PlacePhoto, PhotoCredit"]
        ui["ui.tsx, states.tsx, fx.tsx, map.tsx"]
    end
    subgraph lib["lib/"]
        api["api.ts<br/>api.*, call(), ApiError"]
        sess["session.tsx<br/>useSession, useTripId, useLoad"]
        ip["import-progress.ts<br/>importView, pollDelay"]
        flags["flags.ts<br/>anyCityOn"]
    end
    supa[Supabase Auth]
    proxy["next.config.ts rewrite<br/>/api/* → API_ORIGIN"]
    apiS[FastAPI /api/v1]
    signin --> auth --> supa
    dash --> shell
    trip --> shell
    newtrip --> anycity
    itin --> anycity
    itin --> photo
    exp --> photo
    anycity --> ip
    anycity --> flags
    shell --> sess
    pages --> api
    anycity --> api
    sess --> api
    api -->|Bearer token from Supabase session| proxy --> apiS
```

![Rendered diagram: 9. Web tier: the final frontend `apps/demo-web` (IMD-225)](img/03-system-design-flowchart-3.png)

| Concern | `apps/demo-web` | Notes |
| --- | --- | --- |
| API access | `lib/api.ts`: one `call()` adds `Authorization: Bearer` and `X-Request-ID`, maps the §6.3 error envelope to `ApiError`, retries once after a session refresh | Types are hand-copied from `contracts/openapi.v1.json` and `openapi.any-city.v1.json`, not generated |
| Any-city switch | `lib/flags.ts` `anyCityOn`: ON only when `NEXT_PUBLIC_FEATURES_DISABLED` holds `!any_city_mode` (same rule as `apps/web`, A2 §3.1) | OFF hides the city search, source badges and the attribution footer |
| Deployment | `apps/demo-web/Dockerfile` (`node:22-slim`, `next start`, port 3000); deploy workflows pick it with `<ENV>_WEB_APP_DIR` and pass `API_ORIGIN` and `NEXT_PUBLIC_API_BASE_URL=/api/v1` | [deployment guide](../guides/deployment.md); rollback unsets the variable |
| Map | `components/map.tsx` `TripMap`: MapLibre GL with the OpenFreeMap `liberty` style (`584045d`) | Same tile service as `apps/web` |
| Photos | `components/place-photo.tsx`: `PlacePhoto`, `PhotoCredit`, `PhotoRow` on explore, itinerary and summary | Shows a Commons photo only with its credit and licence; otherwise a neutral category picture (IMD-230, D-F5) |
| Tests | 235 Vitest tests in 14 files (`tests/unit/`, run in RUN-138), 6 Playwright tests with axe in 2 spec files (`e2e/`), CI job `demo-web` | `apps/web` keeps its larger suite |

## 10. Final state at `7b3658d` (RUN-138)

| Concern | Final state | Proof |
| --- | --- | --- |
| Hosting | AWS ap-south-1: ECS Express Mode on Fargate runs the web and API containers; images in ECR; secrets in SSM Parameter Store, passed as ECS `secrets`; logs in CloudWatch; GitHub Actions deploys through an OIDC role | A1 §3 and §4; IMD-99, IMD-102; `infra/aws/services/*.tmpl`, `deploy-staging.yml`, `deploy-production.yml` |
| Data | Amazon RDS PostgreSQL 16 with pgvector; the vectors are in `rag_chunks` in the same database | IMD-105, IMD-115; migration `0007_rag_store` |
| Auth | Supabase Auth for sign-in only; the API verifies tokens (JWKS) and takes the user ID only from the token | IMD-100, IMD-101, IMD-204 |
| Web | `apps/demo-web` (TripBook) is the final frontend; `apps/web` stays as the tested reference and the rollback target | IMD-225 |
| AI chain | Gemini `GEMINI_MODEL_ID` → `GEMINI_FALLBACK_MODEL_ID` once after a 429 or 503 → optional Groq → labelled rule-based plan; at most one repair call overall; embeddings stay with Gemini, with lexical fallback | IMD-222, IMD-223, IMD-112, IMD-33 |
| Live data | Nominatim (search), Overpass (places; backup endpoint after 120 s), Wikivoyage and Wikipedia (guides), Wikimedia Commons (photos), OpenRouteService (routes, distance fallback) | A2; IMD-226; IMD-230 |
| Ranking of live cities | Shortlist reserves min(2 × days, 8) slots for the most notable non-food places | IMD-229 |
| Live prices | Only from OpenStreetMap `fee` and `charge` tags, labelled "OpenStreetMap (not checked)"; otherwise "Price unknown" | IMD-227; IMD-46 still excludes price lookups |
| Deployed state | Staging and production results (switch state, URL, smoke, tag) are not recorded in the repository | [gates.md](../progress/gates.md) SG-7 pre-close, SG-8 not run |

