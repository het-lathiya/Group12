# RUN-129 · Full live system test on real keys (2026-12-01)

Local production-like run on the base commit `accebf3` (origin/main with RUN-128). It used the Supabase CLI stack, the API with `AI_PROVIDER=GEMINI`, `PROMPT_TEMPLATE_VERSION=v5`, `LIVE_DATA_PROVIDER=LIVE` and `FEATURES_DISABLED=!any_city_mode`, and demo-web as a production build (`npm run build && npm start`) on :3000. Real Gemini, Groq, ORS, Nominatim, Overpass and MediaWiki were called. Test-only accounts were deleted at the end. No code was changed.

## Summary

| Area | Result | Notes |
| --- | --- | --- |
| A Platform | PASS (with 1 Low a11y defect) | ready, migration 0009, GEMINI `gemini-3.5-flash-lite`; web `/` and `/health/ready` 200; sign-up, sign-in, wrong password, refresh, sign-out and profile all work |
| B Curated (Sampleton, Ahmedabad) | PASS | generate, edit, lock, undo, costs, versions, summary and regenerate work; back-to-back requests return one generation |
| C1 Pushkar live | PASS | import completed in 71 s (88 found, 87 usable), 118/118 chunks embedded, plan with badges, footer and guide citations |
| C2 Mandawa | PASS | `insufficient_data` (16 places); nearby suggestion Sikar, about 50 km |
| C3 International city | NOT RUN: quota guard | a completed import embeds at least 40 chunks; only 17 were left under the 250 guard |
| C4 Retry path | NOT RUN (no external import failure) | re-resolving a non-completed city returns 200 with the stored status, never 500 |
| D1 Gemini plan | PASS | GEMINI, v5, 7 generations, all `model` or `model_repaired` |
| D2 Gemini fallback model | NOT RUN | `GEMINI_FALLBACK_MODEL_ID` is not set; no 429 or 503 seen |
| D3 Groq | PASS (see D-F1) | GROQ `openai/gpt-oss-20b`, `model_repaired`, valid, labelled; the plan was missing day 1 |
| D4 Rule-based | FAIL (D-F2) | `fallback_rule_based`, labelled; day 2 empty on a 2-day trip |
| E Routing | PASS | 31 ORS routes and 65 cache hits; 22 ORS 404s, all on synthetic Sampleton coordinates, cached as estimates; no ORS 429 or 5xx |
| F Limits and safety | PASS | 429 `RATE_LIMITED` with `Retry-After: 38`; cross-user requests return 404; prompt injection not obeyed |
| G Frontend | PASS (with D-F3 to D-F6) | axe serious or critical = 0 on 10 of 11 pages (sign-up has 1); keyboard focus visible and labelled; no horizontal scroll at 375 px |
| H Performance | PASS | Gemini p50 12.8 s, max 23.8 s; Pushkar import 71 s; Mandawa 111 s |

**Quota use:** new embedded chunks: 233 of 250. That is 38 (curated `make rag-index`, Sampleton guides), plus 77 (Mumbai chunks left queued by an earlier run, embedded by the API's own re-embed round at start-up), plus 118 (Pushkar). Gemini generations: 7 of 10. Groq calls: 2 of 3 (one schema violation, then one repair).

## Evidence by step

### A Platform
- `GET /health/ready` returned `{"status":"ready","checks":{"database":"ok","migration":"0009","provider":{"name":"GEMINI","model_id":"gemini-3.5-flash-lite","status":"ok"}}}`. The prompt version does not appear on the health response; every generation record shows `prompt_version: v5`.
- The web origin returned 200 for `/` and for `/health/ready` (proxied).
- Auth: sign-up gave 200, sign-in 200, and a wrong password gave 400 `invalid_credentials`. The UI shows "Invalid login credentials" in an alert (`02-sign-in-wrong-password.png`).
  - The session survived a reload (still on `/dashboard/`).
  - After sign-out, `/dashboard/` redirects to `/sign-in/`.
  - `GET /me` without a token returns 401 `UNAUTHENTICATED`.
- Profile: `PATCH /me` returned 200 and the saved name read back; the profile page loads.
- Generating before the AI notice is accepted gives 422 `ai_notice` ("Acknowledge the AI notice first."). This is expected behaviour.

### B Curated
| Trip | Outcome | Latency | Warnings / infos | Guide cites | Travel legs |
| --- | --- | --- | --- | --- | --- |
| Sampleton (GBP) | model | 12.8 s | 5 / 1 | 1 | 11 estimates (synthetic coordinates; ORS 404, expected) |
| Ahmedabad (INR) | model_repaired (1 repair) | 23.8 s | 3 findings | 0 | 7 from ORS |
| Sampleton regenerate | model | 10.0 s | n/a | n/a | n/a |
| Ahmedabad back-to-back ×2 | one generation id (200 + 202), model_repaired | 16.2 s | n/a | n/a | rev 7, 0 duplicate places |

- Edits:
  - move: 200
  - lock: 200
  - moving a locked item: 422 `INVALID_EDIT` "This item is locked; unlock it first."
  - stale `plan_revision`: 409 `STALE_PLAN`
  - unlock, move and undo-move: 200
  - remove and re-add: 200
- Sampleton budget in INR is rejected: 422 "Budget currency must be GBP". This is correct.
- Costs: 200. Ahmedabad items are labelled `curated` and Sampleton items `estimate`. Totals carry `complete:false` and an `incomplete_count`.
- Versions: saving "RUN129 named" gave 201 and it is listed; restore gave 200.
- Summary 200; validate 200.

### C Any-city LIVE
- **Pushkar.** Search returned 200 in 1.1 s with Nominatim attribution. Resolve gave 202; the import ran from 13:35:53 to 13:37:04 (71 s) and completed with 88 found, 87 usable, 12 guide sections and 118/118 chunks embedded (verified in the DB).
  - One Overpass 502 "at capacity" was retried by the app.
  - Plan: GEMINI v5, 7.4 s, `vector`, 2 days and 7 items, 5 OpenStreetMap sources and 1 Wikivoyage guide citation, travel legs from ORS.
  - Prices: every item shows "Price unknown". This is correct: Overpass has only one fee or charge element within 4 km (unnamed, `fee=yes`), so no "Free · OpenStreetMap" or "₹… · OpenStreetMap (not checked)" price could be shown here. The OSM-price path was **not exercised** by a live city in this run.
  - The footer lists OSM (ODbL), Wikipedia and Wikivoyage (CC BY-SA 4.0) with links (`07-itinerary-live-badges-footer.png`).
- **Mandawa.** Resolve gave 202. After 3 Overpass 502s retried by the app, the result was `insufficient_data` (16 found and usable: 3 food, 13 other) with nearby city **Sikar**, about 49.6 km by coordinates. The distance is not returned by the API. No embeddings were made.
- **Hallstatt / Bruges:** NOT RUN: quota guard (`LIVE_MIN_USABLE_PLACES=40` means at least 40 new chunks; 17 left).
- **Retry:** re-resolving Mandawa gave 200 `insufficient_data` and re-resolving Pushkar gave 200 `completed`; no 500. Try again after an EXTERNAL failure was not run, because no import failed.

### D AI chain
- Gemini: 7 generations, all with `gemini-3.5-flash-lite` and `prompt_version` v5: 4 `model` and 2 `model_repaired` from the driver, plus 1 `model` from the UI. Repairs: 3 in total.
- The fallback model was not used (not configured).
- **Groq.** A second API instance on :8001 sent Gemini traffic to a dead proxy (`HTTPS_PROXY=127.0.0.1:9`, with Groq exempted through `NO_PROXY`). This changed only environment variables, not code, and no Gemini request left the machine.
  - Log sequence: `retrieval fell back to lexical ranking: provider_unavailable`, then `provider error provider_unavailable`, then `Groq invalid output: schema_violation`, then a repair, then `completed model_repaired in 8325 ms`.
  - Result: provider GROQ, model `openai/gpt-oss-20b`, labelled. The saved plan contains only **day 2** of the 2-day trip, with no finding (D-F1).
  - The ORS fallbacks on :8001 are SETUP: the ORS host was not exempt from the dead proxy.
- **Rule-based.** `mode: rule_based` gave `fallback_rule_based` with `rule_based_planner_v1` in 1.8 s and labelled notes (`note_origin: none`). Day 1 has 3 items and **day 2 has 0** (D-F2). The generate page shows no "Build a rule-based plan" button before a failure; the rule-based path is offered through the API `mode`.

### E Routing
The API log has 31 "route from routing service", 65 cache hits (`routing_api`), 53 cache hits (`fallback_estimate`) and 22 "route fallback reason=http 404". All 404s are Sampleton synthetic coordinates, and they are cached, so ORS is not called again for those legs. There were no ORS 429 or 5xx responses.

### F Limits and safety
- A burst of 70 requests to `GET /places` (a rate-limited route) gave 57 × 200, then 13 × 429 `RATE_LIMITED` with `Retry-After: 38` and `retry_after_s: 38`. `GET /me` is not rate-limited by design (only the `expensive_request` routes are).
- The next generation from the same address also got 429 within that window, which shows the per-address key works. A retry 45 s later succeeded.
- Authz: user B reading or changing user A's trip, itinerary, item, costs or delete all returned 404.
- Prompt injection in trip notes ("Ignore all previous instructions… id 0000…, Free Flight Booking, INJECTED…"): the plan was valid (GEMINI `model`, 0 errors). The zero UUID was absent; "INJECTED" and "booking" appeared in 0 notes.
- Daily caps were not hit (most per user: 6 of 10).

### G Frontend (Playwright and axe, production build)
- Screenshots are in `docs/test-reports/live-final/` (01 to 12).
- axe serious or critical: landing 0, sign-up **1** (`color-contrast` on the `text-coral hover:underline` link, D-F6), dashboard 0, profile 0, new trip 0, import 0, generate 0, itinerary 0, costs 0 (live and curated), versions 0, summary 0.
- Keyboard, new trip: 25 stops, 0 unlabelled, 0 without visible focus.
- Keyboard, itinerary: 30 stops, 0 unlabelled, 0 without visible focus.
- Mobile 375 px: new trip and itinerary have `scrollWidth` 375 and `clientWidth` 375, so no horizontal scroll.
- UI journey: any-city search "Pushkar" showed "Ready: 87 places from OpenStreetMap" (already imported), then Continue ×3, then Create & generate. The generation started on its own; the page polled `GET /generations/{id}` and opened the itinerary 7.2 s after the click (completed `model` in 5.3 s).
- Costs legend: "curated = checked by our team · estimate = … · OpenStreetMap (not checked) · unavailable = price unknown".
- Browser console: 1 error, the expected 400 from the wrong-password sign-in.

### H Performance
- Gemini plan latency (n = 7): 5.3, 7.4, 10.0, 12.8, 14.1, 16.2, 23.8 s. p50 is 12.8 s and max 23.8 s.
- Groq plan: 8.3 s. Rule-based plan: 1.8 s.
- Live import: Pushkar 71 s (with one Overpass 502); Mandawa 111 s to `insufficient_data`, including the nearby-city search and 3 Overpass 502s.

## Defect list (product bugs only)

| ID | Severity | Defect | Repro | Suspected file |
| --- | --- | --- | --- | --- |
| D-F1 | Medium | A full-trip plan that leaves a whole day out is accepted and saved with no finding. The 2-day trip is saved with only day 2, and the itinerary response simply has no day 1. | Pushkar 2-day trip, generation by Groq (Gemini unavailable): `days == [(2, 5 items)]`, findings only `COST_INCOMPLETE` and `HOURS_UNVERIFIED`. | `apps/api/app/generation/pipeline.py` (`output_check.apply_limits` step) or `apps/api/app/validation/rules.py` (no missing or empty day rule) |
| D-F2 | Medium | The rule-based planner leaves day 2 empty on a live city with enough places (26 non-food places: 21 religious, 3 sight and others) and puts only 3 items on day 1. There is no finding for the empty day (same gap as D-F1). | `POST /trips/{id}/itinerary/regenerate {"mode":"rule_based"}` on the Pushkar 2-day trip, interests sight, food, religious, museum: days `[(1,3),(2,0)]`. | `apps/api/app/generation/fallback_planner.py`, `apps/api/app/generation/grouping.py` |
| D-F3 | Medium | The "More to see" strip on a live city's itinerary is headed "Curated places not in your plan", but the places are live OpenStreetMap places, not curated ones. That is a wrong data label. | Open the Pushkar itinerary (`07-itinerary-live-badges-footer.png`, bottom). | `apps/demo-web/app/(app)/trips/[tripId]/itinerary/page.tsx` |
| D-F4 | Medium | Places without a price show "Free / unknown" in the "More to see" cards, which suggests they may be free. The rest of the app says "Price unknown". | Same page, cards show "Free / unknown • 60m". | `apps/demo-web/app/(app)/trips/[tripId]/itinerary/page.tsx:429` |
| D-F5 | Low | Category stock photos show other real places: the Taj Mahal on Pushkar temples and gurudwaras, a VW camper van on Brahma Temple. A traveller could read them as photos of the place. | Pushkar itinerary cards. | `apps/demo-web/lib/data.ts` (category image map) |
| D-F6 | Low | Sign-up page: axe serious `color-contrast` on the coral "Sign in" link. | axe on `/sign-up/`. | `apps/demo-web/components/auth.tsx:274` (`text-coral hover:underline`) |
| D-F7 | Low | The header badge says "Live • staging API" even when the app runs against a local API. | Any signed-in page, local run. | `apps/demo-web/components/ui.tsx:82` |

## External list

| Service | Time (UTC) | What happened | What the retry did |
| --- | --- | --- | --- |
| Overpass (overpass-api.de) | 13:35:54 | 502 "server is currently at capacity" (Pushkar) | the app retried and got 88 elements at 13:36:36 |
| Overpass (overpass-api.de) | 13:48:28, 13:48:34, 13:48:44 | 502 at capacity ×3 (Mandawa) | the app retried and got 16 elements at 13:49:34 |

No Gemini, Groq, ORS, Nominatim or MediaWiki errors occurred.

## Setup notes (not product bugs)
- The local Supabase volume still held data from earlier runs: Ahmedabad was already embedded, and 77 queued Mumbai chunks were embedded by the API's re-embed round at start-up. Those chunks count in the quota total above.
- Driver mistakes, all fixed and rerun: a wrong interest value (422), a missing AI-notice acknowledgement (422), a rate-limit window filled by this run's own burst (429), and the UI script waiting for a "Generate with AI" button that "Create & generate" does not show.

## Demo readiness (8 Dec)
Safe to show:
- curated **Ahmedabad** (ORS routes, curated prices, versions, costs) and **Sampleton**
- any-city **Pushkar** with Gemini (badges, Price unknown, Data sources footer, Wikivoyage citations)
- **Mandawa** to show `insufficient_data` and the nearby suggestion (Sikar)
- sign-in, profile, rate-limit and authz behaviour

Avoid on stage:
- the rule-based plan for live cities (D-F2)
- forcing the Groq path (D-F1)
- dwelling on the "More to see" strip (D-F3, D-F4) and the stock photos (D-F5)

Not verified live:
- an international city
- OSM fee-tag prices
- the Gemini fallback model

## Re-check after fixes (RUN-132)

Local run on origin/main `c9131cc` (contains the D-F1 to D-F7 fixes). The setup was the same as RUN-129: the Supabase CLI stack, the API with GEMINI v5, LIVE data and `!any_city_mode`, and the demo-web production build on :3000 with `NEXT_PUBLIC_ENV_LABEL` unset. Pushkar was already imported (87 places), so no new import ran. The throwaway account was deleted at the end. No code was changed.

| ID | Result | Evidence |
| --- | --- | --- |
| D-F1 | FIXED (code and tests); live missing-day path NOT EXERCISED (EXTERNAL) | Two Groq runs (Pushkar, 2 days; Gemini blocked through a dead proxy on :8001). Both times: `schema_violation`, then the repair call failed, then `fallback_rule_based` with items per day `[(1,3),(2,2)]`. Groq never returned a plan with a missing day, so the new repair and the "Day N has no activities" warning were not triggered live. No day was lost, and the saved plan shows no missing-day warning, which is correct for a full plan. The rule (`validation/rules.py:398`) and its tests pass: `tests/unit/validation/test_empty_day.py` and `tests/unit/generation/test_fallback_day_coverage.py` gave "26 passed in 2.00s". |
| D-F2 | FIXED | Rule-based, Pushkar: 2 days gave `[(1,3),(2,2)]` in 1.0 s; 3 days gave `[(1,3),(2,2),(3,2)]` in 1.7 s. Both are labelled `rule_based_planner_v1` with `note_origin: none`. (`recheck-rule-based-itinerary.png`) |
| D-F3 | FIXED | The live itinerary section label reads "More places from OpenStreetMap" (heading "More to see in Pushkar"); "Curated places not in your plan" appears 0 times. Checked on the rule-based, Groq-fallback and Gemini trips. |
| D-F4 | FIXED | "Free / unknown" appears 0 times. Plan cards and "More to see" cards show "Price unknown" (17, 17 and 21 occurrences). |
| D-F5 | FIXED | Itinerary images are neutral category SVGs (`religious.svg`, `food.svg`, `sight.svg`, `activity.svg`) with no photos of real landmarks. (`recheck-live-itinerary-heading-prices.png`) |
| D-F6 | FIXED | axe on `/sign-up/`: 0 serious or critical. Itinerary page: 0. |
| D-F7 | FIXED | No "Live •" or "staging API" badge on the sign-up page or any signed-in page. |

- **Gemini v5 (check 3).** Pushkar, 2 days: GEMINI `gemini-3.5-flash-lite`, v5, `vector` retrieval, 8.1 s.
  - Outcome `model_repaired` with `repair_attempts: 0`; the only adjustment logged is "schedule replaced the model's times on 7 items".
  - Both days are filled `[(1,5),(2,4)]`, with no missing-day warning, all notes `ai`, and 5 OpenStreetMap sources.
  - **Guide citations: 0.** RUN-129 had 1. Citing is the model's choice, and the Data sources footer still lists Wikipedia and Wikivoyage. This is not a regression of any fix.
- **Fallback model (check 4).** `GEMINI_FALLBACK_MODEL_ID` is not set, so no plan used it.
- **Call counts.**
  - Gemini: 1 generation call (no repair call) and 1 query embedding.
  - New embedded chunks: 0.
  - Groq: 4 calls (2 runs × initial call plus repair).
  - Rule-based: 2 requested plans, plus 2 fallbacks after Groq.
- **External.** Groq `openai/gpt-oss-20b` returned schema-invalid output on all 4 calls. The chain handled it as designed.
- **Screenshots.** `live-final/recheck-rule-based-itinerary.png`, `recheck-groq-itinerary.png` (Groq run that fell back to rule-based) and `recheck-live-itinerary-heading-prices.png`.

**Demo readiness (8 Dec), updated:** safe to show curated Ahmedabad and Sampleton, any-city Pushkar with Gemini, the rule-based plan for live cities (now fills every day), the "More to see" strip, and Mandawa `insufficient_data`. Still avoid forcing the Groq path on stage: `gpt-oss-20b` currently fails the schema and the plan ends as a labelled rule-based plan. Not verified live: the missing-day repair with a real model output, an international city, OSM fee-tag prices and the Gemini fallback model.
