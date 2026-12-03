# RUN-144 · place-photo-links part

- Owner: Manal (Manal Patel)
- Status: PR_OPEN candidate on `feat/place-photo-links`
- Base commit: af77e8f (on `main`)
- Traces to: IMD-230 (place photos from Wikimedia Commons)

## Why

Curated places carry no OSM `wikidata` or `wikipedia` link, so the IMD-230 photo step skipped all of them: Ahmedabad had 0 photos for 103 places. Pixabay was tried and refused (0 of 12 correct places, and its terms forbid permanent hotlinking and automated mass queries). Google Places Photos was ruled out by the team (paid).

## What changed

- `apps/api/app/livedata/providers/geoapify.py`: `GeoapifyLinks` finds the OSM feature with the place's name within 1 km of its coordinates (Geoapify geocoding), refuses a different name (`same_place`), and returns that feature's `wikipedia` and `wikidata` values, validated by the existing `osm_wikipedia` and `osm_wikidata` rules. Two requests per place, 0.25 s apart (free plan: 5 a second). Errors name the HTTP status only, never the key.
- `apps/api/app/places/photos.py`: with `GEOAPIFY_API_KEY` set, `python -m app.places.photos --destination <slug>` first links the destination's unlinked places (`link_places`, at most 300 per run), then runs the unchanged Commons step. `--no-links` skips the lookup; a Geoapify error is a warning and the photo step still runs. Live imports are unchanged (they get links from Overpass).
- `apps/api/app/places/repository.py`: `unlinked_places` (active, not stay, no link, no photo) and `set_place_links`; both lookups take an optional list of place IDs.
- Itinerary generation: `pipeline.run` starts `photos.start_photos_for_places` for the request's shortlist, in the background, for every generation (AI and rule-based). It links the shortlisted places that have none (Geoapify) and stores their Commons photos, within a 90 s budget; the plan never waits for it and a failure only logs. Each place is looked up once per process. It runs only with `LIVE_DATA_PROVIDER=LIVE` (staging, production), so the fakes' SAMPLE photos never reach real places. The photos are on the place rows, so the itinerary (API-24) shows them as soon as they are stored, and every later trip reuses them.
- `apps/api/app/core/config.py`, `apps/api/app/livedata/factory.py`: optional `GEOAPIFY_API_KEY`; `get_link_finder` gives None when it is empty or a placeholder.
- `apps/api/.importlinter`: the new adapter is the third allowed `httpx` importer in `app.livedata`.
- `apps/demo-web/components/ui.tsx`, `apps/demo-web/app/privacy/page.tsx`: "Powered by Geoapify" and OpenStreetMap credit in the footer (required by the free plan); Geoapify listed among outside services.
- `.env.example`, `docs/secrets.md`: the new variable.

No migration, no API shape change: the links go into the existing `osm_wikidata` and `osm_wikipedia` columns (0010), and the seed never writes those columns, so a re-seed keeps them.

## Commands

- `pytest tests/unit` (WSL, this branch only): `2171 passed, 1 warning`
- `pytest tests/api/test_live_import_jobs.py tests/unit/generation/test_generation_photos.py` (WSL PostgreSQL 18 + pgvector): `36 passed`
- `ruff check app tests`: `All checks passed!`; `ruff format --check app tests`: `284 files already formatted`
- `mypy app`: `Success: no issues found in 143 source files`
- `lint-imports --config .importlinter`: `Contracts: 8 kept, 0 broken.`
- demo-web `npx vitest run`: `Tests  283 passed (283)`; `npx tsc --noEmit`: exit 0; `npx eslint` on the two changed files: no output

## Live local check

`python -m app.places.photos --destination ahmedabad` with `LIVE_DATA_PROVIDER=LIVE`: `linked: 19`, `candidates: 19`, `found: 16`, `kept: 17`, `dropped: 0`. Ahmedabad went from 0 to 17 places with a photo (of 103, stays excluded), each a Commons file of that place (for example Sabarmati Ashram `GANDHI_ASHRAM_03.jpg`, Adalaj Stepwell `Adalaj_step_well.jpg`, Sidi Saiyyed Mosque `Sidi_Saiyyed_Mosque,_Ahmedabad.jpg`). All 17 URLs pass demo-web's `usableImage` filter (upload.wikimedia.org image, commons.wikimedia.org page). A new 3-day trip's itinerary (API-24) returned a photo on 3 of 15 items. About 142 Geoapify credits were used for 103 places.

Generation step, with no model call (`mode: rule_based`, `LIVE_DATA_PROVIDER=LIVE`), after clearing Ahmedabad's photos and links: the plan completed in 288 ms; the background step logged `place links … looked_up=27 linked=5` and `place photos … candidates=5 found=4 kept=4 dropped=0`; within about 30 s the trip's itinerary showed photos on 3 of 15 items (Jama Masjid, Teen Darwaza, Sidi Saiyyed Mosque). The log held no Gemini or Groq call.

## Acceptance

- Unlinked curated places get correct links and photos: verified live (17 places) and by `test_geoapify.py`, `test_geoapify_links_are_stored_only_for_unlinked_places`.
- A nearby place with another name never lends its link: verified (`same_place` cases from live data, refused without a details call).
- No key in logs or errors: verified by test.
- Without the key nothing changes: verified (`get_link_finder` test; the CLI prints `linked: -`).
- Every generation starts the photo step for its shortlist without waiting: verified by `test_generation_photos.py` and live (288 ms plan, photos stored after).
- Only the given places are touched, once per process: verified by `test_generation_photo_step_links_and_photographs_only_the_given_places_once`.
- Fake providers never store photos: verified by `test_fake_providers_never_store_photos_on_real_places`.

## Open issues

- Coverage is limited to places that OSM links to Wikidata or Wikipedia and whose entry has a freely licensed photo: 17 of 103 in Ahmedabad. Restaurants and small places keep the category image. Some famous places (for example Bhadra Fort) were not linked because the OSM name differs from ours; a Commons search by location could cover them later.
- Staging and production: the AWS account owner adds `GEOAPIFY_API_KEY` to SSM and to the API task definition's `secrets`; generations then fill photos by themselves. Running the command once per curated destination fills all its places up front.
- A photo found during a generation appears when the itinerary is next loaded; with an AI generation (several seconds) most are stored before the plan is.
- The once-per-process memory resets on restart (a `shortcut:` comment in `photos.py`).

## Proposed decisions

- Record Geoapify (free plan, attribution in the footer) as the place-link source for curated destinations in the decision register.

## Blockers

none
