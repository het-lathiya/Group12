# TripBook — AI Travel Planner

IT314 Software Engineering course project, Group 12, Dhirubhai Ambani University, Autumn 2026-27.

- **Live application:** <https://gr-7fc38db4bd524b78b0bb8503a8931e01.ecs.ap-south-1.on.aws> (release `v1.0.1`)
- **Demo video:** link in the submission form
- **Course documents:** [docs/course/README.md](docs/course/README.md)

## About

A signed-in traveller describes a trip: destination, dates, budget, pace and interests. TripBook returns a day-wise, costed itinerary that the traveller can edit. The Gemini model proposes the plan from a shortlist of places. The backend checks every place and recalculates every time, travel gap and price in code. Each estimate is labelled, and the plan is saved with its warnings.

## Features

- Trip wizard for destination, dates, travellers, budget, pace and interests.
- Day-by-day itinerary drafted by the Gemini model from a shortlist of places and checked by the backend.
- Times, travel gaps and costs calculated in code, with every estimate labelled.
- Any-city planning from OpenStreetMap and Wikivoyage data.
- Guide passages and their sources shown on each stop.
- Place photos from Wikimedia Commons, each with its credit.
- Editing: reorder, retime, remove, add, lock and replace stops, with the plan checked after every change.
- Plan versions, a trip summary and a print view.
- A labelled rule-based plan when the model is unavailable.
- Sign-in with a confirmed email address or with Google.

## How it works

```mermaid
flowchart LR
    B["Browser (Next.js)"] --> A["API (FastAPI)"]
    B --> S["Supabase Auth (sign-in)"]
    A --> S
    A --> D[("PostgreSQL + pgvector (RDS)")]
    A --> G["Gemini model"]
    A --> R["Rule-based planner"]
    A --> O["OpenStreetMap, Wikivoyage, Wikimedia Commons"]
    A --> T["OpenRouteService"]
    subgraph AWS["AWS ECS (ap-south-1)"]
        A
    end
```

The web app and the API run as containers on Amazon ECS. The browser only displays what the API returns; prices, totals, times and travel gaps are always computed by the API.

## Tech stack

| Area | Tools |
| --- | --- |
| Web | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, dnd-kit, TanStack Query, react-hook-form, zod |
| API | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (async, psycopg 3), Alembic |
| Data | PostgreSQL 16 with pgvector (Amazon RDS in staging and production) |
| Auth | Supabase Auth (sign-in only) |
| AI | Gemini through `google-genai` for generation and embeddings, behind a provider interface |
| Maps and routing | MapLibre GL JS, OpenFreeMap, OpenRouteService |
| Hosting and CI | AWS ap-south-1: Amazon ECS (Fargate), ECR, SSM Parameter Store, CloudWatch; GitHub Actions |
| Testing | pytest, Vitest, Testing Library, Playwright, axe |

## Quality

- API line coverage: 93.64% (10194/10886 lines), measured at the production commit ([05-unit-testing.md](docs/course/05-unit-testing.md)).
- Web line coverage: 88.62% for the reference app `apps/web` and 79.62% for the deployed frontend `apps/demo-web` ([05-unit-testing.md](docs/course/05-unit-testing.md)).
- Mutation scores: 92.22% for the scoped API modules and 93.18% for the scoped web modules ([08-mutation-testing.md](docs/course/08-mutation-testing.md)).
- CI on every pull request: lint, types, import rules, unit, API, authorization and end-to-end tests, secret scan, dependency audit.

## Team

| Name | Role |
| --- | --- |
| Nidhi Chauhan (group leader) | AI Engineer (Provider Layer and Generation Pipeline) |
| chaudhari kirtan sandipbhai | DevOps Engineer and Integration Lead |
| Manal Patel | Backend Engineer (Core API and Budget) |
| Het Lathiya | Backend Engineer (Auth, Generation Jobs and Itinerary Editing) |
| Mohammad Junaid Kureshi | Backend and QA Engineer (Routing, Validation and Security Testing) |
| Malhar Mer | Database Engineer (Migrations, Places Data and Fallback Planner) |
| Jeel Fefar | Database and Data Engineer (ORM, Places API and Ranking) |
| Manya Rana | AI/ML Engineer (Prompt Engineering, Validation and Evaluation) |
| Manasvi Rathore | Frontend Engineer (Web App Lead) |
| Krrish Kamani | Frontend and QA Engineer (Accessibility and End-to-End Testing) |

## Run locally

Prerequisites: Git, Docker with Compose, the Supabase CLI, Python 3.12 (`.python-version`), Node LTS (`.nvmrc`) with npm, and GNU Make. Run everything from the repository root:

```bash
make setup        # API virtual environment and web packages
make stack-up     # local Supabase stack: auth and Postgres
make db-migrate   # apply the migrations
make seed         # load the SAMPLE fixture destination
make api          # API on http://localhost:8000
make web          # web app on http://localhost:3000
```

`make test` runs all tests except end-to-end, `make e2e` runs the Playwright journeys with the MOCK provider, and `make check` runs everything a pull request needs. `make help` lists every target. Environment variable names are in `.env.example`; real values go in untracked `apps/api/.env` and `apps/web/.env.local`.

## Repository structure

```text
apps/api/        FastAPI backend: modules in app/, tests, SQL migrations
apps/demo-web/   Final Next.js web app (deployed frontend)
apps/web/        First Next.js web app (MVP screens)
contracts/       OpenAPI contract and AI JSON Schemas
data/            Sample fixture destination, curated places and destination guides
docs/            Specification, course documents, guides, progress and test reports
eval/            Evaluation datasets, results and reports
infra/aws/       AWS set-up scripts and ECS service templates
security-audit/  Security and quality audit reports
```

## Documentation

- [Course documents index](docs/course/README.md)
- [Specification](docs/spec/IMPLEMENTATION_SPEC.md)
- [Project rules](docs/guides/project-rules.md)
- [Deployment guide](docs/guides/deployment-guide.md)
- [Security audit](security-audit/EXECUTIVE_SUMMARY.md)

## Credits

- Map and place data © OpenStreetMap contributors (ODbL).
- Guide text from Wikivoyage and Wikipedia (CC BY-SA).
- Photos from Wikimedia Commons, credited per photo.
- Maps by OpenFreeMap.
- Routing by OpenRouteService.
- Geocoding by Nominatim and Geoapify.
