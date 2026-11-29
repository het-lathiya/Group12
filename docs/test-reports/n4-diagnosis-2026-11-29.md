# RUN-110B — N4 live guide citation diagnosis, 29 November 2026

Owner: Manya Rana. Base: `03bd855` (origin/main, including N3 pause re-embedding).
Related: RUN-107 N4, RUN-109B; IMP-316, IMP-318, IMP-726; FR-138–FR-140.
Report only; no application, prompt, contract or migration changes.

**Finding:** six guide passages reached the rendered prompt, but Gemini returned no guide
citation IDs. All six returned place citations survived through API-24. The first absence
is at model output; this trace shows no citation being discarded downstream.

## Setup and live-provider limitations

- Docker worked; compose `db` started with its blank tmpfs, the auth stub was applied, and
  Alembic reached `0009 (head)`. Local Supabase supplied real sign-up and JWT verification.
- API: `AI_PROVIDER=GEMINI`, `LIVE_DATA_PROVIDER=LIVE`, any-city ON, auth stub ON.
  `/health/ready` returned 200, ready, database OK, schema `0009`, Gemini OK. No web server.
- The default Overpass endpoint returned 502 at capacity on all three bounded attempts;
  that import failed `provider_unavailable`. A retry used the existing `OVERPASS_BASE_URL`
  setting with `https://overpass.private.coffee/api/interpreter`; its status endpoint was
  healthy and the search-to-completed poll took 8.29 s. No provider code was changed.
- Pushkar (`N82799646`, town, IN): 86 places found, 85 usable/stored; 12 guide documents,
  31 guide chunks, 85 place chunks. Import completed at 05:26:21 UTC.
- Configured `gemini-embedding-2` immediately reported `provider_quota_exhausted`, leaving
  0/116 embedded. N3 paused retries until 30 November 00:00 UTC. One single-text probe of
  the other supported model, `gemini-embedding-001`, succeeded (768 dimensions, 614 ms).
  The API restarted with that local model override, and its normal re-embed worker finished
  **116/116** chunks (31/31 guide, 85/85 place) before generation. Chunk counts and the
  vector retrieval check confirmed a complete index for `gemini-embedding-001`. This diagnosis does not
  verify retrieval with the quota-exhausted configured embedding model.
- One 2-day trip: 14–15 December 2026, one adult, INR 20,000, saved default preferences and
  acknowledged AI notice. Generation `e8bba13b-3182-4c50-9973-0f7536354415` ran
  05:28:13–05:28:22 UTC: GEMINI `gemini-3.5-flash-lite`, prompt `v2`, outcome `model`,
  2 days / 8 items, no model or deterministic repairs, latency **9,285 ms**.
  Retrieval was `vector`, **461 ms**; provider call latency was 5,242 ms.

An operator script outside the repository observed the existing function boundaries without
altering requests or responses. `app.generation` logging was DEBUG only for the generation;
other work used INFO. It inspected rendered prompt JSON and raw model JSON in memory and
recorded only counts, types and citation IDs. No prompt body, raw response text, key, token
or account credentials are included here.

## Citation trace (a)–(f)

| Step | Observation |
| --- | --- |
| (a) Guide passages retrieved | **6** after MMR, returned to the request builder; vector retrieval also returned best chunks for 85 places. |
| (b) Placed into the actual prompt | **6 guides + 6 place passages = 12**, IDs below. All six retrieved guide IDs reached the rendered request; none was truncated. |
| (c) Instructions ask for guide citations? | **Yes, conditionally:** v2 rule 6 asks for a passage's `passage_id` in `source_ids` when a note relies on it. This applies to guide passages too. It has no separate instruction to use or cite a guide. Metadata selected `gr-2` / `io-2`. |
| (d) Raw model output has guide citation IDs? | **No: 0.** Before adapter parsing, the sole raw response had 8 items and 6 citation references, all six to supplied place passages. No unknown citation IDs. |
| (e) Validator/mapper kept citations? | **Yes for all 6 emitted citations.** Adapter output was valid `GroundedItineraryOutput` (io-2). Output check, schedule mapping and save input each retained the same six place IDs; `unknown_source_ids=0`, `rejected_items=0`. Guide IDs remained absent: there were none in the raw response to keep. |
| (f) API sources shown | API-24 returned 6 sources on 6/8 items: **6 place, 0 guide**, matching the raw IDs exactly. Every source identified OpenStreetMap, ODbL 1.0, its attribution, copyright URL and retrieval date 2026-11-29. |

These are chunk UUIDs, in rendered prompt order. The API column identifies the returned item
(day/item); the guide rows have no citation in the raw response or saved API result.

| Prompt position | Kind | Passage ID | API-24 day/item |
| --- | --- | --- | --- |
| 1 | guide | `4779082c-b34b-4126-a0bc-2ebcf126d22f` | none |
| 2 | guide | `64db7af6-9ad9-4cd5-9be8-3e0cee1a4430` | none |
| 3 | guide | `834be852-7a7d-4b0e-b1f8-898af2c065b2` | none |
| 4 | guide | `71253864-9edd-4d41-a1c0-2d7b05801e49` | none |
| 5 | guide | `bfd8dda4-4c44-4360-a732-081efafa1d74` | none |
| 6 | guide | `2bf5d31e-5576-417c-b814-d80620406541` | none |
| 7 | place | `50e60b98-a596-4bce-ac30-e789c94c0923` | 2/1 |
| 8 | place | `3406fb2b-1183-4208-a0da-c8cce1cfc2c5` | 2/2 |
| 9 | place | `f9def3c1-7f7e-4567-8bba-8057bc436bbd` | 1/1 |
| 10 | place | `49699a26-9dbe-43da-87a6-5f91b36f8f2d` | 2/3 |
| 11 | place | `0e71e620-3138-4bfa-a25c-5a2f3f544dc2` | 1/3 |
| 12 | place | `d4834313-ebed-4b32-b5d4-b0f62b10b0b8` | 1/4 |

The live observation locates the omission at Gemini's source selection. It does not establish
why the model chose no guide or whether any note actually needed one; v2 permits empty
citations for notes that do not rely on passages. Guide-preservation regressions below are
separate scripted evidence, since this live response did not exercise that path with a guide ID.

**Proposed fix (not implemented):** evaluate a new prompt version that explicitly asks notes to use and cite relevant supplied guide passages when useful, with live grounding checks and no attachment of unused sources.

## Groq probe

`GROQ_API_KEY` non-empty name check: **no**. Result: **not verified: no key**.
No primary failure injection or Groq generation was run; provider, valid io output, latency
and citation behavior on Groq are unverified.

## Verification and cleanup

- `python -m app.db.auth_stub --if-missing`: `auth stub: applied`;
  `alembic upgrade head` / `alembic current`: `0009 (head)`.
- Live driver: API-76 → API-77 → API-78 → full embedding count → API-07 → API-14 →
  API-22 → API-23 → API-24; one live generation completed. A trace consistency check
  confirmed identical retrieved/prompt guide IDs and identical emitted/API place IDs.
- Existing offline regressions: `pytest tests/api/test_itinerary.py tests/api/test_live_generation.py -k n4 -q`.
  Result: `2 passed, 30 deselected in 6.22s`. These exercise supplied guide citations
  separately from the live trace.
- Full `make check` and browser E2E were not run for this report-only change.
- All three local throwaway accounts (failed import, quota interruption, completed trace)
  were globally signed out (204) and deleted (200); credentials existed only in memory.
  The API shut down after the trace. Compose DB and local Supabase are stopped before push.
