# AI Travel Planner (TripBook)

IT314 Software Engineering course project, Group 12, Dhirubhai Ambani University, Autumn 2026-27.

TripBook is a web application where a signed-in traveller describes a trip (destination, dates, budget, pace and interests) and receives a day-wise, costed and editable itinerary. The Gemini model proposes the plan from a shortlist of places, and the backend checks every place, recalculates every time, travel gap and price in code, labels each estimate and saves the plan with its warnings. Place facts and destination guides are retrieved with pgvector and shown as sources. When the model fails, a rule-based planner produces a labelled plan. Travellers can reorder, retime, remove, add and lock stops, see a cost breakdown and a map, and plan for any city using OpenStreetMap data.

- **Live application:** <https://gr-7fc38db4bd524b78b0bb8503a8931e01.ecs.ap-south-1.on.aws> (release `v1.0.0-rc3`, AWS ap-south-1)
- **Demo video:** link in the submission form
- **Course documents:** [docs/course/README.md](docs/course/README.md) is the index of all course documents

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
```

The binding technical details are in [docs/spec/IMPLEMENTATION_SPEC.md](docs/spec/IMPLEMENTATION_SPEC.md).
