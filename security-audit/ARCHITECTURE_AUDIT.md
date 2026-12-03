# Architecture audit

Audit date: 3 December 2026. Code audited: `main` at `bda83b7`. Production runs the same application code: its `/health` reports build `46b0757`, and `git diff --stat 46b0757 bda83b7 -- apps infra .github` is empty. Fixes are on branch `fix/security-headers-audit` and are **not deployed**.

Everything below was read from the code, the migrations, the workflows and the live services, not from the project documents alone.

## Components

| Layer | What runs | Evidence |
| --- | --- | --- |
| Frontend (deployed) | `apps/demo-web`: Next.js 16 (App Router), React, TypeScript; `next start` in a `node:22-slim` container as user `node` | `apps/demo-web/Dockerfile`, `next.config.ts`; production answers `X-Powered-By: Next.js` |
| Frontend (reference, rollback) | `apps/web`: Next.js standalone build, TanStack Query, shadcn/ui, MapLibre | `apps/web/next.config.ts`; deploy default when `PRODUCTION_WEB_APP_DIR` is unset (`deploy-production.yml`) |
| Browser → API | demo-web calls same-origin `/api/v1`, rewritten by Next.js to `API_ORIGIN`; apps/web calls `NEXT_PUBLIC_API_BASE_URL` directly | `apps/demo-web/next.config.ts` rewrites |
| Backend | FastAPI on uvicorn, Python 3.12, Pydantic v2, SQLAlchemy 2 async + psycopg 3; container user `app` (uid 10001) | `apps/api/Dockerfile`, `app/main.py` |
| Database | PostgreSQL 16 + pgvector on Amazon RDS (production), Supabase CLI stack locally | `infra/aws/02_rds.sh`, `migrations/sql/0001`–`0010` |
| Authentication | Supabase Auth (email/password, Google OAuth) issues JWTs; the API verifies them with JWKS (ES256/RS256/EdDSA) or HS256 | `app/auth/tokens.py` |
| Authorization | Every `/api/v1` route depends on `current_user`; repositories filter by the token's user id; Postgres RLS policies as a second layer | `app/main.py` (router-level `Depends(current_user)`), `migrations/sql/0005_mvp_security.sql`, `tests/authz/` |
| AI | `ModelProvider` interface: GEMINI (primary + optional fallback model), optional GROQ, MOCK; rule-based fallback planner | `app/ai/factory.py`, `app/ai/providers/` |
| RAG | Curated place records and team-written guides embedded with Gemini embeddings into `rag_chunks` (pgvector); lexical fallback | `app/rag/`, `migrations/sql/0007_rag_store.sql` |
| Any-city live data | Nominatim (city search), Overpass (places), MediaWiki/Wikidata/Commons (descriptions, photos), imported by a background job | `app/livedata/`, `app/places/live_jobs.py` |
| Routing | OpenRouteService with a database route cache and a distance estimate fallback | `app/routing/` |
| Background work | In-process asyncio tasks: stale-generation reaper and live-import reaper; generations run as in-process tasks (2 at a time) | `app/main.py` lifespan, `app/generation/jobs.py` |
| Hosting | AWS ap-south-1: ECS Express Mode (Fargate) for web and API, ECR images, RDS, SSM Parameter Store for secrets, CloudWatch logs | `infra/aws/`, `infra/aws/services/*.json.tmpl` |
| CI/CD | GitHub Actions: `ci.yml` (lint, types, unit, API, authz, contract, audit, guards, attribution), `e2e.yml`, `course-reports.yml`, `deploy-staging.yml`, `deploy-production.yml` (OIDC role, no stored AWS keys) | `.github/workflows/` |
| Logging | JSON lines on stdout with a redaction filter for keys, tokens, secrets, passwords and Authorization; access log stores a 12-character user hash, never the user id | `app/core/logging.py`, `app/core/request_id.py` |

No queue, cache server (Redis), Elasticsearch, Kubernetes or Docker Compose is used in production. `docker-compose`-style local services are the Supabase CLI stack and a `pgvector/pgvector:pg16` test container.

## API surface

40 operations (36 in `contracts/openapi.v1.json`, 4 more with any-city mode ON in `contracts/openapi.any-city.v1.json`). Two are public (`GET /health`, `GET /health/ready`); the other 38 sit under `/api/v1` behind `current_user`. The full list and the test matrix are in [API_TEST_REPORT.md](API_TEST_REPORT.md).

Interactive docs (`/docs`, `/redoc`, `/openapi.json`) are mounted only outside production (`app/main.py`, `docs_enabled = settings.app_env != "production"`); production answers 404 for all three (verified).

## Trust boundaries

1. **Browser → web container.** Public pages; signed-in pages read the Supabase session from browser storage (`storageKey: "tripbook-demo-auth"`).
2. **Browser/web → API.** Bearer token in `Authorization`; CORS allows the configured web origins only, no credentials.
3. **API → database.** One connection string from SSM; one transaction per request.
4. **API → model providers.** Prompts carry trip data, curated places and retrieved passages; outputs are parsed into a fixed schema and validated in code.
5. **API → OpenStreetMap/Wikipedia services and ORS.** External responses are parsed, validated and stored; they reach prompts only as quoted data.

## Feature switches in production

The production deploy log shows `PRODUCTION_FEATURES_DISABLED: !any_city_mode`, so any-city mode is ON (API-76 to API-79 mounted). The nine cut extensions are not built (IMD-65).
