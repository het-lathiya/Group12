# RUN-146 · intercity-fares part

- Owner: Manal (Manal Patel)
- Status: PR_OPEN candidate on `feat/intercity-transport`
- Base commit: c55d57a (on `main`)
- Traces to: FR-071, FR-072 (costs and budget settings); proposed API-80 to API-82

## Why

The budget had no way to count getting to the destination: the transport line was only the traveller's own per-day allowance. Yaanmitra (yaanmitra.in) publishes a free, keyless, read-only API that compares flights, trains, buses, outstation cabs, self-drive cars and bikes between Indian cities, each fare labelled `listed` (as the travel site lists it for that date) or `estimated` (indicative), with its source site and read time.

## What changed

- `apps/api/app/livedata/providers/yaanmitra.py`: the adapter. `find_place` (`/places`) and `route` (`/routes/{from}/{to}?date&passengers`).
  - Calls are spaced 2 s apart by the existing `Throttle` (30 requests a minute allowed); a 429 or 503 is never retried and its `Retry-After` defers every later call.
  - A timeout, a connection error, 502 or 504 is retried twice with a 1 s, then 2 s backoff.
  - Answers are kept per process (routes 15 minutes, Yaanmitra's own window; places a day); identical questions at the same time share one request; a failure is never kept.
  - Fixed base URL, path segments validated (`^[a-z0-9][a-z0-9-]{0,79}$`), query encoded by httpx, 1 MB body limit, https-only links. An option missing a required field (price, label, times, duration) is dropped, never filled in. Errors name the HTTP status only, never the body.
- `apps/api/migrations/sql/0011_intercity_fare.sql` (+ down, + Alembic revision): five nullable `budget_settings` columns for the chosen fare (origin, INR amount for the group one way, label, summary, read time); all null or all set.
- `apps/api/app/budget/engine.py`: `CostInputs.intercity` is added to day 1 and to the transport line, which is then labelled `estimate` (a listed fare is not a confirmed price). With a budget in another currency the fare is not added (no conversion, as for place prices).
- `apps/api/app/budget/{schemas,service,router}.py`:
  - API-80 `GET /trips/{id}/transport?origin=&date=`: every mode with each option's price, label, source, read time and link; whether the answer is a stored snapshot or a live search, when Yaanmitra read it and when this server received it; the attribution line; the chosen fare.
  - API-81 `PUT /trips/{id}/transport/choice` (`origin`, `date`, `option_id`): reads the fare again from Yaanmitra (or the kept answer), never from the request, and stores it.
  - API-82 `DELETE /trips/{id}/transport/choice`: stops counting it.
  - API-80 and API-81 use the per-user `expensive_request` limit. Yaanmitra unavailable or busy is 503 `SERVICE_UNAVAILABLE` (with `Retry-After` when given) and no provider detail; the costs routes keep working.
- `apps/demo-web/components/transport.tsx`, costs page: the "Getting there" card. Loading, empty, error-with-retry and missing-city states; Listed fare / Estimate badges; stored or live, read and received times; "Check on <site>" only when a link was given; "Use this fare" and "Remove"; Yaanmitra's attribution. The browser calls only our API.
- `apps/demo-web/app/privacy/page.tsx`: Yaanmitra listed among outside services.
- Contracts and web types regenerated; contract list, authorization matrix and `/health/ready` head (0011) updated.
- `.env.example`: `YAANMITRA_TIMEOUT_S=70` (no key exists, none is added).

## Commands

- `pytest tests/unit -m 'not live'` (WSL mirror): `22 failed, 2184 passed, 3 deselected`. The 22 are `tests/unit/evaluation/*` and fail because the mirror has no `.git` ("run record lacks git_commit"); none touches this change.
- `pytest tests/unit/livedata/test_yaanmitra.py -m 'not live'`: `22 passed, 1 deselected`
- `pytest tests/contract -m 'not live'`: `126 passed, 2 deselected`
- `pytest tests/authz -m 'not live'`: `101 passed, 14 skipped`
- `pytest tests/api` (PostgreSQL 18 + pgvector), at the branch head: `1 failed, 726 passed`. The one was `test_me.py::test_a_valid_token_for_a_deleted_account_is_401`, caused by the local `apps/api/.env` copied in for the live check; without it `pytest tests/api/test_me.py`: `31 passed`.
- `ruff check app tests`: `All checks passed!`; `ruff format --check app tests`: `289 files already formatted`
- `mypy app`: `Success: no issues found in 144 source files`
- `lint-imports --config .importlinter`: `Contracts: 8 kept, 0 broken.`
- demo-web `npx vitest run`: `Tests  291 passed (291)`; `npx tsc --noEmit`: exit 0; `npx eslint` on the changed files: exit 0

## Live local check

API on the WSL mirror, `AI_PROVIDER=MOCK`, rule-based plan, migration 0010 → 0011 applied. Trip to Ahmedabad, 2 adults, 20 Dec 2026, budget 30,000 INR:

- Search from Jaipur: 200 in 14.1 s, `data=live`; flights 8, trains 7, buses 9, cabs 6, self-drive 6, bikes 2. Train fares `listed` (ConfirmTkt), the rest `estimated`. The same search again: 0.02 s, same `retrieved_at` (kept answer).
- Choose `train:0` (740.00 listed): transport line 0.00 unavailable → 740.00 estimate; day 1 60.00 → 800.00, day 2 unchanged; planning total 66.00 → 880.00.
- A fare no longer listed, an unknown city, a past date: 422 with the field named. Clear: total back to 66.00.
- Yaanmitra unreachable (API restarted behind a dead proxy): search 503 in 4.1 s after two retries, "Intercity fares are unavailable right now. Please try again later."; costs still 200. The log holds the warnings and no key or token.

## Acceptance

- Fares come only from Yaanmitra and are never invented: verified (`parse_option` drops incomplete options; the choice is re-read from the source, `test_choosing_a_fare_reads_it_from_the_source_and_adds_it_to_day_1`).
- Listed and estimated fares are shown and stored apart, and neither counts as confirmed: verified (badges, `fare` column, transport line `estimate`).
- Freshness is shown: verified (snapshot or live, read and received times).
- Rate limits are respected and failures degrade: verified by `test_yaanmitra.py` (429/503 not retried, Retry-After, backoff, cache, shared request, failures not kept) and live (503, costs unaffected).
- Another user's trip is 404 on all three routes: verified (`test_another_users_trip_is_not_found`, authorization matrix).
- The model never sees or writes a fare: verified by design; nothing in `app.generation` reads it.

## Open issues

- One way only: Yaanmitra answers one direction; a return trip is a second search and is not added.
- Fares are INR. A budget in another currency shows the chosen fare but does not add it (no conversion source is in the project).
- The cache and the throttle are per process; several API containers each keep their own (shortcut, as for the other live-data clients). A live search can take up to a minute and holds the throttle while it runs.
- Rentals (`/rentals`) and the MCP server are not used.
- One real call is kept as `test_live_place_and_route` (`pytest -m live`), never in CI.

## Proposed decisions

- Record Yaanmitra (free, keyless, attribution required, "Confirm on the operator's site before booking") as the source of intercity fares in the decision register. IMD-46 excludes in-app booking and live prices: this shows labelled indicative fares, links to the source site and books nothing; the team should confirm that reading.
- Add API-80 to API-82 and migration 0011 to the specification registers.

## Blockers

none
