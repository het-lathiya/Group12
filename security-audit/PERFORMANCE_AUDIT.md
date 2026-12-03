# Performance audit

Audit date: 3 December 2026. **No load, stress or soak test was run**: production is the only hosted environment that was reachable, and the audit rules forbid denial-of-service style testing there. What follows is measured latency from single requests, the capacity limits in code and infrastructure, and what a load test should check.

## Measured (production, single requests)

| Request | Samples | Result |
| --- | --- | --- |
| `GET /health` (API) | 10 sequential | p50 0.11–0.22 s, all 200 |
| `POST /api/v1/trips` with a 2 MB body, no token | 1 | 401 after 0.9 s (the body is read before rejection, SEC-05) |
| Landing page (web) | Several | 200, served from the Next.js static cache |

## Capacity in code and infrastructure

| Item | Value | Where | Note |
| --- | --- | --- | --- |
| API task size | 0.25 vCPU, 512 MB, 1 task (min = max = 1) | `infra/aws/services/api.production.json.tmpl:7-12` | No autoscaling; one task failure means downtime until ECS replaces it |
| Web task size | 0.25 vCPU, 512 MB, 1 task | `web.production.json.tmpl` | Same |
| Concurrent generations | 2 per task, others queue | `app/generation/jobs.py:28-34` | A generation can take up to ~70 s (35 s timeout × 2 attempts) |
| Concurrent live imports | 1 per task | `app/places/live_jobs.py:69-82` | Overpass can take up to 90 s |
| Outbound timeouts | Gemini 35 s, ORS 8 s, Nominatim 10 s, Overpass 90 s/45 s, MediaWiki 10 s | `app/core/config.py` | Every external call is bounded |
| Database | Single-AZ RDS, 20 GB gp3 | `infra/aws/02_rds.sh` | Instance class set by the owner |
| Route cache | Travel times cached in `route_cache` | `0004_ai_and_plan.sql:139` | Cuts ORS calls on regeneration |
| Request body size | Unlimited | SEC-05 | Memory risk on a 512 MB task |

## Risks

| ID | Risk | Severity | Recommendation |
| --- | --- | --- | --- |
| PERF-1 | One 512 MB API task with no body limit: a handful of large requests could exhaust memory | Medium (same root cause as SEC-05) | Body limit; consider 2 tasks once SEC-10 has a shared limiter |
| PERF-2 | Single task per service: no redundancy during deploys or task failure | Low for a course release | `minTaskCount: 2` before public launch |
| PERF-3 | No measured capacity: unknown how many concurrent signed-in users the stack holds | Not verified | Run k6 or Locust on a **staging copy**, never production: 10 → 50 virtual users over reads and edits, generation with the MOCK provider, watch p95, error rate, task memory and RDS CPU |
| PERF-4 | Web performance (Core Web Vitals, bundle size) not measured | Not verified | Lighthouse on the landing, dashboard and itinerary pages |
