# API test report

Audit date: 3 December 2026. Target: the production API (signed out only) and the API test suites in CI. The production origin is not written in this repository; it is in the deploy job's output.

## Method

1. Every operation was listed from `contracts/openapi.any-city.v1.json` (the contract with any-city mode ON, as in production).
2. Each `/api/v1` operation was called on production **without a token**, with placeholder UUIDs (`00000000-0000-4000-8000-000000000001`) and, for writes, a `{}` JSON body. No real identifier was used and nothing could be changed, because every call was rejected before any handler ran.
3. Token tampering, methods, CORS, unknown routes, docs routes and large bodies were probed with single requests (no load, no fuzzing loops).
4. Signed-in behaviour (validation, ownership, rate limits, business rules) comes from the CI test suites against a real migrated PostgreSQL.

## Results on production (signed out)

| ID | Test | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| API-T01 | All 38 `/api/v1` operations without a token | 401 `UNAUTHENTICATED` | `status 401 : 38 operations`; no other status | Pass |
| API-T02 | Token `garbage` | 401 | 401 | Pass |
| API-T03 | Unsigned token, `alg: none` | 401 | 401 | Pass |
| API-T04 | `Authorization: Basic ...` | 401 | 401 | Pass |
| API-T05 | `GET /health` | 200, status and build | 200 | Pass |
| API-T06 | `GET /health/ready` | 200 without internal detail | 200; reports the model id, migration head and database status | Low finding SEC-08 |
| API-T07 | `/docs`, `/redoc`, `/openapi.json` | Not served in production | 404 with the error envelope | Pass |
| API-T08 | Unknown route | 404 envelope, no stack trace | 404 envelope | Pass |
| API-T09 | `DELETE` and `TRACE /health` | 405 | 405; the body's error code is `NOT_FOUND` | Informational (SEC-11) |
| API-T10 | Malformed JSON body without a token | 401 before parsing | 422 `VALIDATION_ERROR` | Low finding SEC-07 |
| API-T11 | 2 MB body without a token | Rejected early | 401 after 0.9 s; no body size limit in code | Medium finding SEC-05 |
| API-T12 | CORS preflight from a foreign origin | No `Access-Control-Allow-Origin` | 400, no allow-origin | Pass |
| API-T13 | CORS with `Origin: null` | No allow-origin | None | Pass |
| API-T14 | Security response headers | HSTS, nosniff, frame denial, CSP | **None sent**; `server: uvicorn` | High finding SEC-01, Low SEC-03 (fixed on this branch, not deployed) |
| API-T15 | `http://` origin | Redirect to https | 502 from the load balancer | Low finding SEC-09 |
| API-T16 | Latency of `GET /health` (10 sequential calls) | Under 1 s | p50 0.11–0.22 s | Pass (not a load test) |

## Results in CI (signed in, local stack)

| Suite | What it proves | Last result on `main` (`7b3658d`) |
| --- | --- | --- |
| `make test-api` | Every route's status codes, validation errors, envelope, business rules, rate limits and generation failures against PostgreSQL | `711 passed` |
| `make test-authz` | Route inventory: every `/api/v1` route needs a token; user B gets 404 for user A's trips, items, versions, saved places and generations; RLS policies; headers | `91 passed, 14 skipped` (skips are cut extensions) |
| `make test-contract` | Adapter contracts and the committed OpenAPI file match the code | `126 passed` |

On this branch `tests/authz/test_security_headers.py` was run locally: `9 passed`.

## Not tested

- Mass assignment and validation on production (needs a test account). In code, every request body is a Pydantic model, most with `extra="forbid"` (for example `auth/schemas.py:29`, `generation/schemas.py:19`), and identifiers and owner ids come from the path and the token, never the body.
- Rate limits on production (would spend AI quota and a real user's daily limit).
- Fuzzing and load testing (out of scope: no denial-of-service testing on production).
