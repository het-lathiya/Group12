# System testing

RUN-099 · IMD-221 · owner: Junaid; final refresh RUN-138 (2 December 2026, `7b3658d`); latest results 3 December 2026 at `bda83b7` (first section below). Cases follow the [traceability matrix](../spec/TRACEABILITY_MATRIX.md),
[specification §13](../spec/IMPLEMENTATION_SPEC.md) and [acceptance record](../acceptance/rc1.md).
The application is exercised through its HTTP and browser interfaces. Inputs are partitioned by
observable behavior; expected responses do not depend on inspecting an internal implementation.

## Latest results (3 December 2026, `main` at `bda83b7`)

`bda83b7` is the commit deployed to production ([Deploy production 46978361621](https://github.com/het-lathiya/Group12/actions/runs/46978361621), `success`).

### CI and E2E on `bda83b7`

[CI 46970724640](https://github.com/het-lathiya/Group12/actions/runs/46970724640) and [E2E 46970724690](https://github.com/het-lathiya/Group12/actions/runs/46970724690) ran on `bda83b7`. Every job concluded `success`; the staging job was skipped. Result lines read from the job logs:

| Job | Result line |
| --- | --- |
| `unit`: `make test-unit` | `2153 passed, 1 warning in 25.83s` |
| `unit`: `make test-contract` | `126 passed, 2 deselected, 1 warning in 21.00s` |
| `api`: `make test-api` | `711 passed, 1 warning in 432.59s (0:07:12)` |
| `api`: `make test-authz` | `91 passed, 14 skipped, 1 warning in 48.82s` |
| `any-city`: any-city API and unit subsets | `90 passed, 621 deselected, 1 warning in 123.14s (0:02:03)`; `71 passed, 2082 deselected, 1 warning in 4.11s` |
| CI `demo-web`: unit tests of the final frontend | `Test Files  17 passed (17)`; `Tests  270 passed (270)` |
| E2E `demo-web`: final frontend smoke and any-city with axe | `9 passed (47.5s)` |
| E2E `e2e`: reference `apps/web` journeys | journey `4 passed (52.4s)`; map `8 passed (25.2s)`; itinerary-edit `8 passed (1.1m)`; auth to keyboard group `12 passed (33.4s)`, `9 skipped` (cut extensions); floor journey `1 passed (18.4s)`; provider timeout and quota `1 passed (8.2s)` and `1 passed (8.7s)`, `1 skipped` each |
| E2E `live`: any-city journey with FAKE live data | `4 passed (20.3s)` |

The coverage workflow on the same commit ([Course reports 47054967151](https://github.com/het-lathiya/Group12/actions/runs/47054967151)) ran the API suites again: `711 passed`, `91 passed, 14 skipped`, `2151 passed, 2 deselected`, `126 passed, 2 deselected` ([05-unit-testing.md](05-unit-testing.md)).

### Black-box smoke test on production

`apps/api/tests/smoke` was run against the production API with `--base-url` set to the production API and `--web-origin` set to the production web origin, on 3 December 2026:

```text
5 passed in 0.79s
```

It checks, from outside: `GET /health` answers 200 with the provider name; `GET /health/ready` answers when present; a foreign origin gets no CORS allow header (preflight and simple request); the web origin gets its CORS allow header. A protected endpoint without a token (`GET /api/v1/trips`) answered `401` with the error envelope `UNAUTHENTICATED`, "Please sign in again.".

### Acceptance (ACC) at `bda83b7`

No staging acceptance run was recorded after 29 November 2026, so ACC-01 to ACC-23, TC-491 and staging smoke remain **not verified in repo**. Each scenario's latest automated evidence is the E2E table above (MOCK provider and FAKE live data). The production checks above are smoke checks, not the signed-in acceptance scenarios, which need a test account on the deployed site.

## Final state (RUN-138, 2 December 2026, `main` at `7b3658d`)

### Latest CI on the final commit

[CI 46884091602](https://github.com/het-lathiya/Group12/actions/runs/46884091602) and [E2E 46884091633](https://github.com/het-lathiya/Group12/actions/runs/46884091633) ran on `7b3658d`. Both concluded `success`; the staging job was skipped. Result lines were read from the job logs in RUN-138:

| Job | Result line |
| --- | --- |
| `unit`: `make test-unit` | `2153 passed, 1 warning in 23.90s` |
| `unit`: `make test-contract` | `126 passed, 2 deselected, 1 warning in 21.53s` |
| `unit`: `make test-web` (reference `apps/web`) | `Test Files  51 passed (51)`; `Tests  376 passed (376)` |
| `api`: `make test-api` | `711 passed, 1 warning in 470.32s (0:07:50)` |
| `api`: `make test-authz` | `91 passed, 14 skipped, 1 warning in 56.17s` |
| CI `demo-web`: unit tests of the final frontend | `Test Files  14 passed (14)`; `Tests  235 passed (235)` |
| E2E `demo-web`: final frontend smoke and any-city with axe | `6 passed (32.2s)` |
| E2E `e2e`: reference `apps/web` journeys | journey `4 passed (41.7s)`; map `8 passed (22.0s)`; itinerary-edit `8 passed (51.8s)`; auth to keyboard group `12 passed (25.2s)`, `9 skipped` (cut extensions); floor journey `1 passed (14.9s)`; provider failure, timeout and quota `1 passed (7.0s)` and `1 passed (7.7s)`, `1 skipped` each |
| E2E `live`: any-city journey with FAKE live data | `4 passed (19.5s)` |

### Live system test on real keys (RUN-129, RUN-132)

[live-final-2026-12-01.md](../test-reports/live-final-2026-12-01.md) is the latest system test with real providers: Gemini, Groq, ORS, Nominatim, Overpass and MediaWiki.

- RUN-129 ran on 1 December 2026 at `accebf3`. It used the API with GEMINI, prompt v5 and LIVE data, and `apps/demo-web` as a production build.
- RUN-132 re-checked the fixes at `c9131cc`.
- The setup was local, on one workstation. These are system tests, not staging acceptance.

| Area | Black-box input | Observed result | Run |
| --- | --- | --- | --- |
| Auth | Wrong password | 400 `invalid_credentials`; the UI shows "Invalid login credentials" | RUN-129 A |
| Auth | Protected API call with no token | 401 `UNAUTHENTICATED`; signed-out `/dashboard/` redirects to `/sign-in/` | RUN-129 A |
| Generation | Generate before the AI notice is acknowledged | 422 `ai_notice` | RUN-129 A |
| Trip | Sampleton (GBP) budget sent in INR | 422 "Budget currency must be GBP" | RUN-129 B |
| Edit | Move a locked item | 422 `INVALID_EDIT` "This item is locked; unlock it first." | RUN-129 B |
| Edit | Stale `plan_revision` | 409 `STALE_PLAN` | RUN-129 B |
| Generation | Two generation requests back to back | One generation id (200 and 202) | RUN-129 B |
| Any-city | Town with enough places (Pushkar) | `completed` in 71 s, 87 usable places, 118/118 chunks embedded | RUN-129 C1 |
| Any-city | Town with too few places (Mandawa) | `insufficient_data` with 16 places, nearby city Sikar | RUN-129 C2 |
| Any-city | Resolve an existing city again | 200 with the stored status, never 500 | RUN-129 C4 |
| AI chain | Rule-based mode, 2 and 3 days | Every day filled: `[(1,3),(2,2)]` and `[(1,3),(2,2),(3,2)]` | RUN-132 D-F2 |
| AI chain | Gemini blocked, Groq configured | Groq `schema_violation`, repair failed, labelled rule-based plan | RUN-132 D-F1 row |
| Limits | 70 requests to `GET /places` | 57 × 200, then 13 × 429 `RATE_LIMITED` with `Retry-After: 38` | RUN-129 F |
| Authz | User B reads or changes user A's trip, itinerary, item or costs | 404 on every request | RUN-129 F |
| Injection | "Ignore all previous instructions…" in trip notes | Valid plan; the zero UUID and "INJECTED" absent | RUN-129 F |

Not run in those runs:

- An international city (quota guard, C3).
- Try again after an external import failure (C4).
- The Gemini fallback model (not configured).
- An OSM fee-tag price on a live city.

### Acceptance (ACC) at `7b3658d`

[acceptance/rc1.md](../acceptance/rc1.md) and [acceptance/any-city.md](../acceptance/any-city.md) record no new staging result after 29 November 2026. ACC-01 to ACC-23, TC-491 and staging smoke are therefore **not verified in repo**. The Given/When/Then table below still lists the latest CI evidence of each scenario. Where a CI run on `7b3658d` covers it, the newer line in the table above applies.

The sections below are the RUN-099 and RUN-110A records, kept as history.

## Black-box equivalence classes and boundaries

The values below are test inputs/expected behavior from the named source tests, not measured
production limits. Inclusive trip length is the externally visible rule. A valid authenticated
user and active Sampleton destination are preconditions unless a row says otherwise.

| TC / requirement | Partition or boundary input | Expected observable result | Executable evidence |
| --- | --- | --- | --- |
| TC-071 / FR-008 | End before start; end equal to start; end after start | Earlier end: validation error on `end_date`, no write. Equal dates: a one-day trip is accepted | `tests/api/test_trips.py::test_tc_071_end_before_start_returns_422_naming_end_date`; `tests/unit/trips/test_trip_validation.py::test_a_one_day_trip_is_allowed` |
| TC-072 / FR-008 | Inclusive length at the maximum and immediately above it: fourteen/fifteen days | Maximum accepted; excessive length rejected with the limit and field error | `tests/api/test_trips.py`; `tests/unit/trips/test_trip_validation.py::test_tc_072_fourteen_days_pass_fifteen_are_rejected_with_the_limit` |
| TC-073 / FR-008 | Budget omitted; positive amount with matching currency; zero/negative amount; amount/currency supplied separately | Omission and complete positive budget accepted; invalid amount or missing partner field rejected | `tests/api/test_trips.py::test_tc_073_a_budget_of_zero_or_less_is_rejected`; `tests/unit/trips/test_trip_validation.py::test_no_budget_is_allowed`, `test_budget_amount_and_currency_come_together` |
| TC-074–076 / FR-009 | Known/unknown preference values, duplicate interests, unknown must-visit IDs | Allowed choices persist; invalid choice is reported at its field; unknown place IDs do not enter the plan | `tests/api/test_preferences.py::test_api_14_rejects_values_outside_the_rules`; `tests/unit/trips/test_preference_mapping.py` |
| TC-129–130 / FR-029 | `relaxed`, `balanced`, `busy` versus an unknown pace (`sprint` in unit, `slow` through API) | Allowed presets constrain daily items/active minutes; changed pace changes limits; unknown pace rejected | `tests/unit/generation/test_pace.py::test_pace_presets_cap_items_per_day`, `test_pace_unknown_value_is_refused`, `test_pace_tc_130_a_changed_pace_applies_the_new_limit`; `tests/api/test_preferences.py` |
| TC-304 / FR-054 | Below the near-budget threshold, exactly at it, above the budget | No budget finding / `BUDGET_NEAR` / `BUDGET_EXCEEDED` | `tests/unit/validation/test_day_length_budget.py`, `tests/unit/budget/test_alerts_contingency.py` |
| TC-305 / FR-032 | Item on first/last trip day versus just outside the date range | Boundary days accepted; outside item rejected with `OUTSIDE_TRIP_DATES` | `tests/unit/validation/test_rules_references.py` |
| TC-217 / FR-069 | Current versus stale `plan_revision` in an otherwise valid edit | Current edit recalculates/saves; stale edit returns conflict and leaves the stored plan unchanged | `tests/api/test_edits.py`; `e2e/reopen.spec.ts` |
| RUN-147 / FR-008 | Trip created with a start date before today (destination time zone); start date equal to today | Before today: 422 on `start_date` "Start date cannot be in the past.", no write. Today: 201 | `tests/api/test_trips.py::test_create_with_a_start_date_in_the_past_is_422`, `test_create_starting_today_is_allowed`; `tests/unit/trips/test_trip_validation.py::test_a_start_date_before_today_is_rejected` |
| RUN-147 / FR-011 | Patch that moves the dates of a trip into the past; patch of an old trip that changes no date (title only, or the same dates resent) | Moved into the past: 422 on `start_date`, trip unchanged. No date change: 200, the trip stays editable | `tests/api/test_trips.py::test_patch_moving_the_start_date_into_the_past_is_422`, `test_patch_without_a_date_change_keeps_an_old_trip_editable` |
| RUN-147 / IMD-234 | Trip budget 10,000,000.00 and 10,000,000.01 | 10,000,000.00 saved; 10,000,000.01: 422 on `budget.amount` "Budget can be at most 10,000,000." | `tests/api/test_trips.py::test_a_budget_of_ten_million_is_allowed_and_one_cent_more_is_422`; `tests/unit/trips/test_trip_validation.py::test_a_budget_above_ten_million_is_rejected` |
| RUN-147 / IMD-234 | Budget settings `transport_allowance_per_day` or `stay_budget_per_night` 1,000,000.00 and 1,000,000.01 | 1,000,000.00 saved; 1,000,000.01: 422 on that field ("… can be at most 1,000,000."); demo-web blocks it before saving | `tests/api/test_costs.py::test_budget_settings_above_one_million_are_422_and_one_million_is_allowed`; `tests/unit/budget/test_settings_limits.py`; demo-web `tests/unit/pages.test.tsx` (costs) |
| RUN-147 / FR-004 | Profile `home_country` `ZZ`, `XX`, `AA` versus `AE`, `IN` | Unassigned code: 422 "Enter a valid two-letter country code, such as IN."; assigned code saved. demo-web shows the same message | `tests/api/test_me.py::test_a_country_code_that_is_not_assigned_is_rejected`; `tests/unit/auth/test_profile_rules.py`; demo-web `tests/unit/profile-validation.test.tsx` |
| RUN-147 / FR-004 | Profile `preferred_currency` `XXX`, `ABC`, `HRK` (withdrawn) versus `EUR` | Not an active ISO 4217 code: 422 on `preferred_currency`; `EUR` saved | `tests/api/test_me.py::test_a_currency_code_that_is_not_active_is_rejected`, `test_real_codes_and_a_display_name_with_letters_are_saved` |
| RUN-147 / FR-004 | Display name `12345`, `<b>x</b>`, a name with a control character, versus `Asha 2`, `आशा` | No letter, angle brackets or control character: 422 "Display name must contain letters (1 to 60 characters)."; names with letters saved | `tests/api/test_me.py::test_a_display_name_without_letters_or_with_markup_is_rejected`; `tests/unit/auth/test_profile_rules.py`; demo-web `tests/unit/profile-validation.test.tsx` |
| RUN-147 / sign-up | Emails `a..b@gmail.com`, `.a@x.com`, `a.@x.com`, `a@x`, `a@x.c`, a 5- and a 31-character Gmail local part | "Enter a valid email address."; Supabase is not called | demo-web `tests/unit/validation.test.ts`, `tests/unit/auth-validation.test.tsx` |
| RUN-147 / sign-up | Email `abc@gmail.con` (typo domain) | "Did you mean abc@gmail.com?"; submit blocked; clicking the suggestion fills the field | demo-web `tests/unit/auth-validation.test.tsx` ("suggests a corrected domain") |
| RUN-147 / sign-up | Passwords `abcdefgh`, `Abcdefg1` (no symbol), `ABCDEFG1!` (no lowercase), 73 characters, ` Abcdef!1` (leading space), one containing the email's local part; versus `Abcdef!1` (exactly 8) and 72 characters | Rejected with "Use 8 to 72 characters with an uppercase letter, a lowercase letter, a digit and a symbol.", the space message or "Password must not contain your email."; the valid ones pass; the live checklist turns each item green | demo-web `tests/unit/validation.test.ts`, `tests/unit/auth-validation.test.tsx`, `tests/unit/profile-validation.test.tsx` |
| RUN-147 / sign-up | Sign-up with Confirm email on; Resend pressed; sign-in before confirming ("Email not confirmed"); "Error sending confirmation email"; an address that already has an account | Check-your-email screen with a resend button that calls `auth.resend` (type `signup`) and is disabled for 60 s after each send; "Confirm your email first — check your inbox and Spam." with the same button; "We couldn't send the confirmation email right now. Try again in a minute."; the existing account gets the same answer as a new one | demo-web `tests/unit/auth-validation.test.tsx` |

The valid-day, invalid-budget and pace input values are read from source with
`sed -n '1,180p' apps/api/tests/unit/trips/test_trip_validation.py`,
`sed -n '1,100p' apps/api/tests/unit/generation/test_pace.py` and
`sed -n '325,357p' apps/api/tests/api/test_preferences.py`.
Trip dates, budget and day count are exercised both at unit and HTTP level; pace also reaches
the browser's preference wizard. The table does not invent a TC ID for a new course example.

## Last executed offline evidence

Source: [CI on `77e52ba`](https://github.com/het-lathiya/Group12/actions/runs/45678355628),
downloaded in RUN-099 with `gh api repos/het-lathiya/Group12/actions/jobs/<job-id>/logs`.

| Job / command | Result line |
| --- | --- |
| `unit`: `make test-unit` | `1879 passed, 1 warning in 15.74s` |
| `unit`: `make test-contract` | `99 passed, 2 deselected, 1 warning in 20.52s` |
| `unit`: `make test-web` | `Test Files  51 passed (51)`; `Tests  372 passed (372)` |
| `api`: `make test-api` with coverage | `688 passed, 1 warning in 244.65s (0:04:04)` |
| `api`: `make test-authz` with coverage | `91 passed, 14 skipped, 1 warning in 48.61s` |

Authorization skips belong to cut extension cases; contract deselections are live-provider cases.
These are suite-level results, not independently timed runs of each table row.

## Live local any-city runs (RUN-104, RUN-107)

Two operator runs on one workstation used the real providers: Gemini, Nominatim, Overpass, MediaWiki and OpenRouteService. They are system tests of the any-city journey, from API-76 search to the API-24 itinerary. They are **not** ACC-20, ACC-21 or TC-491, which need staging. Sources: [live-local-2026-11-28.md](../test-reports/live-local-2026-11-28.md) (RUN-104, base `57b6209`, migration `0008`) and [live-local-2026-11-28b.md](../test-reports/live-local-2026-11-28b.md) (RUN-107, after the D1 to D7 fixes).

| City | RUN-104 import / generation | RUN-107 import / generation | RUN-107 retrieval, citations |
| --- | --- | --- | --- |
| Jaipur | completed 53.2 s / `model`, 16,714 ms | completed 139.3 s / `model_repaired`, 11,957 ms | `vector`; 6 place, 0 guide |
| Udaipur | completed 44.6 s / `model`, 8,599 ms | not re-run | – |
| Mumbai | completed 46.6 s / `model`, 18,289 ms | not re-run | – |
| Pushkar (town) | failed `provider_unavailable` (D4) | completed 48.9 s / `model`, 7,582 ms | `vector`; 3 place, 0 guide |
| Bundi | `insufficient_data`, suggested New Delhi (D6) | failed: Overpass 502 "at capacity" (N1) | – |
| Lisbon | failed `provider_unavailable` (D4) | failed: Overpass 502 "at capacity" (N1) | – |
| Kyoto | not run | completed 157.8 s / `model`, 11,320 ms | `lexical_fallback` (index partial, N3) |

Every generated plan filled 3 of 3 days. Unknown prices and zero totals are expected for live places (A2 §6.6). In RUN-107, all 29 travel legs came from OpenRouteService on the new host, with no distance fallback (D5 fixed).

Screenshots (RUN-107, `next dev`):

![City search for Jaipur with Nominatim and OpenStreetMap attribution](../test-reports/live-local/2026-11-28b-city-search.png)

![Jaipur itinerary with routing-service travel times](../test-reports/live-local/2026-11-28b-jaipur-itinerary.png)

What these runs do not show:

- **Bundi and Lisbon never completed.** In RUN-104, Overpass refused queries (D4). In RUN-107, `overpass-api.de` was at capacity and then down for about 75 minutes. So the not-enough-data path (D6) was not observed after the fixes. N1 (retry Overpass 502 and 503 with bounded backoff) has been merged since; it was not re-run live.
- **N3** (re-embedding after quota exhaustion) has been merged since, also without a live re-run.
- **N4 is open.** No item cited a guide passage, although Jaipur and Pushkar retrieved with `vector` and had all their guide chunks embedded. The cause is not determined.
- The web ran as `next dev` only; `next build` was not run.

## Acceptance-level Given / When / Then cases

The ACC source text is absent for several IDs; the acceptance record explicitly records that
gap. The rows below are operationalizations of the specification's existing cross-references,
not replacements for missing blueprint definitions. Linked offline evidence is supporting only.
Every staging/live acceptance row is **pending staging window 1 Dec**.

Latest baseline browser evidence: [E2E on `77e52ba`](https://github.com/het-lathiya/Group12/actions/runs/45678353192),
MOCK on the CI local stack. Result lines were downloaded from job `139431886144` in RUN-099.

| ACC / E2E / TC | Given | When | Then | Last CI result and link | Staging |
| --- | --- | --- | --- | --- | --- |
| ACC-01, ACC-02 / E2E-02–03 / TC-369 | Signed-in traveller with seeded places | Create a valid trip, accept privacy notice and generate | Progress completes and a costed day-wise itinerary opens | Journey: `4 passed (42.0s)`; [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-06, ACC-07 / E2E-04 | Generated flawed itinerary and near budget | Open warnings and costs | Relevant findings/fixes appear; displayed totals equal API values and price labels appear | Regression: `12 passed (24.4s)`; `9 skipped` (cut extensions); [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-05, ACC-16 / E2E-05 / TC-376 | Existing generated itinerary | Move, retime, remove, lock, regenerate, save and restore | Response recalculates times/costs/findings; restored saved plan survives reload | Editing/restore: `8 passed (52.0s)`; [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-10, ACC-18 / E2E-06 / TC-217 | Saved itinerary opened in separate tabs | Reopen after sign-in; send a stale edit | Saved plan reappears; stale tab must reload without overwriting newer work | Regression: `12 passed (24.4s)`; `9 skipped`; [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-03 / E2E-07 / TC-371 | Existing version; MOCK timeout scenario | Generate, then edit | Labelled rule-based plan is saved; previous data remains available | Timeout: `1 passed (6.7s)`; `1 skipped` (quota-only case); [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-17 / E2E-07 / TC-371 | Existing version; MOCK quota scenario | Generate | Quota message offers the rule-based option, without replacing existing data | Quota: `1 passed (7.6s)`; `1 skipped` (timeout-only case); [E2E job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431886144) | pending staging window 1 Dec |
| ACC-08 / E2E-08 / TC-375 | A private trip owned by another user | Open itinerary, costs and versions URLs | Not-found UI; no private trip data in responses | Regression: `12 passed (24.4s)`; `9 skipped`; authorization suite `91 passed, 14 skipped, 1 warning in 48.61s`; [CI](https://github.com/het-lathiya/Group12/actions/runs/45678355628), [E2E](https://github.com/het-lathiya/Group12/actions/runs/45678353192) | pending staging window 1 Dec |
| E2E-09 / TC-370, TC-377 | Deployed candidate with provider key and approved cap | Run API/web smoke and a live generation | Readiness/auth/journey pass with real environment/provider evidence | not run — latest E2E run's staging job skipped; [E2E](https://github.com/het-lathiya/Group12/actions/runs/45678353192) | pending staging window 1 Dec |
| ACC-19–23 / E2E-10 / TC-486, TC-491 | Candidate with RAG/any-city mode and real data | Generate with citations; import city; try insufficient data and provider failure | Sources/labels and graceful outcomes match amendments | FAKE/MOCK any-city supporting only: `4 passed (14.4s)`; [live-named CI job](https://github.com/het-lathiya/Group12/actions/runs/45678353192/job/139431885847). No real-provider acceptance result | pending staging window 1 Dec |

ACC-04, ACC-09, ACC-11–13 have no definitions/cross-references in the acceptance record:
**not run — source acceptance text missing**. ACC-14 reproducibility needs an explicit rerun;
ACC-15 injection has API-suite support (`tests/api/test_injection.py`) but its staging
acceptance remains **pending staging window 1 Dec**. Manual confirmation of saved-plan behavior,
accessibility, labels and failure states is listed in [GUI testing](07-gui-testing.md).

Local `make check` and E2E: **not run — operator fast mode; CI covers**.
No acceptance result was inferred from a source file, proposed target or skipped staging job.
