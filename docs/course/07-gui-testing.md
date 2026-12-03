# GUI testing

RUN-122B · IMD-225 · owner: Krrish; final refresh RUN-138 (2 December 2026, `7b3658d`). The final frontend is `apps/demo-web`; `apps/web` remains the
tested reference. Browser results below were retrieved from the cited E2E jobs during this run.
No local full E2E run or hosted manual session was performed for this evidence update.
Latest results: 3 December 2026 at `bda83b7` (first section below).

## Latest results (3 December 2026, `bda83b7`)

### Playwright and axe at `bda83b7`

The demo-web job of [E2E 46970724690](https://github.com/het-lathiya/Group12/actions/runs/46970724690) ran on `bda83b7`, the commit deployed to production, and concluded `success` (production build, local auth and database stack, `AI_PROVIDER=MOCK`, `LIVE_DATA_PROVIDER=FAKE`, any-city ON). Three tests were added since `7b3658d`: Google sign-in without a magic link, the public Privacy/Terms/Support pages, and the landing map selecting its stop list.

```text
✓ e2e/any-city.spec.ts:12:3 › @live any-city mode › search → import → completed → selected, then live labels and attribution on the itinerary (20.0s)
✓ e2e/any-city.spec.ts:47:3 › @live any-city mode › a city with too few places suggests a nearby city (5.7s)
✓ e2e/smoke.spec.ts:6:1 › GET /health/ready is proxied to the API and is ready (39ms)
✓ e2e/smoke.spec.ts:12:1 › landing and sign-up pages have no serious or critical axe violations (11.0s)
✓ e2e/smoke.spec.ts:21:1 › sign-in and sign-up offer Google and no magic link (IMD-232) (9.9s)
✓ e2e/smoke.spec.ts:35:1 › Privacy, Terms and Support are public pages linked from the footer and sign-in (7.8s)
✓ e2e/smoke.spec.ts:51:1 › the landing preview map and its stop list select each other (9.2s)
✓ e2e/smoke.spec.ts:66:1 › sign in → dashboard → new trip with a curated city → generate → itinerary (18.3s)
✓ e2e/smoke.spec.ts:142:1 › landing Jaipur card → sign in → new trip searches Jaipur (4.4s)
9 passed (47.5s)
```

The reference `apps/web` GUI specs passed in the `e2e` job of the same run: journey `4 passed (52.4s)`, map `8 passed (25.2s)`, itinerary-edit `8 passed (1.1m)`, auth to keyboard group `12 passed (33.4s)` with `9 skipped` (cut extensions). The demo-web unit and component tests passed in CI: `Tests  270 passed (270)`.

### Browser check of the production site (3 December 2026)

The public pages of the deployed demo-web were opened in a browser at desktop size and at 375 × 812 (mobile):

| Check | Page | Result |
| --- | --- | --- |
| Page loads, no console errors | `/`, `/sign-in` | Pass: 200, no console error |
| No horizontal scroll at 375 px | `/` | Pass: `scrollWidth` 375 = viewport 375 |
| Images have `alt` | `/` | Pass: 0 images without `alt` |
| Buttons and links have an accessible name | `/` | Pass: 0 without text, `aria-label` or `title` |
| One `h1`, page language set | `/` | Pass: one `h1`, `lang="en"` |
| Landing content matches what a user can pick | `/` | **Finding:** the landing hero and prompt chips name Jaipur, Mumbai, Manali, Udaipur and Kochi. The curated destination list holds Ahmedabad only; other cities are reachable only through the any-city search (ON in production: the deploy used `PRODUCTION_FEATURES_DISABLED=!any_city_mode`), which imports them live on first use. Recorded in [12-not-implemented.md](12-not-implemented.md) |

The signed-in pages were not checked by hand on production, because that needs a test account on the deployed site. The E2E journeys above cover them with MOCK and FAKE providers.

## Final state (RUN-138, 2 December 2026, `7b3658d`)

### Playwright and axe on the final commit

The demo-web job of [E2E 46884091633](https://github.com/het-lathiya/Group12/actions/runs/46884091633/job/143470529529) ran on `7b3658d` and concluded `success`. It used a production build, the local auth and database stack, `AI_PROVIDER=MOCK`, `LIVE_DATA_PROVIDER=FAKE` and any-city ON. The test titles and the result line were copied from the job log in RUN-138:

```text
✓ e2e/any-city.spec.ts:12:3 › @live any-city mode › search → import → completed → selected, then live labels and attribution on the itinerary (17.0s)
✓ e2e/any-city.spec.ts:46:3 › @live any-city mode › a city with too few places suggests a nearby city (5.3s)
✓ e2e/smoke.spec.ts:6:1 › GET /health/ready is proxied to the API and is ready (30ms)
✓ e2e/smoke.spec.ts:12:1 › landing and sign-up pages have no serious or critical axe violations (9.0s)
✓ e2e/smoke.spec.ts:21:1 › sign in → dashboard → new trip with a curated city → generate → itinerary (13.9s)
✓ e2e/smoke.spec.ts:76:1 › landing Jaipur card → sign in → new trip searches Jaipur (3.8s)
6 passed (32.2s)
```

The curated smoke test (`smoke.spec.ts:21`) goes on from the itinerary to `/explore/`. There it replaces one place's API response with a SAMPLE image and checks three things: the photo is visible, the credit "Photo: Sample Photographer (MOCK), CC BY-SA 4.0" appears on hover, and the credit links to its Wikimedia Commons file page. Then it runs axe. This is the GUI test of IMD-230; it uses a mocked image, not a real Commons call.

| Page or state scanned by `expectNoSeriousA11y` | Spec |
| --- | --- |
| `/` landing and `/sign-up/` | `smoke.spec.ts:12` |
| `/dashboard/`, `/trips/new/` (curated), `/trips/<id>/itinerary/`, `/trips/<id>/explore/` | `smoke.spec.ts:21` |
| `/trips/new/` after the Jaipur landing card | `smoke.spec.ts:76` |
| `/trips/new/` after a live import, live itinerary | `any-city.spec.ts:12` |

**RUN-136 explore fixes.** Axe found two serious problems on the explore page, which the explore scan above now guards:

- `cad31bb`: unsaved map pins were white text on `#ff5a36` (3.1:1). They are now slate `#475569` (7.6:1).
- `7b3658d`: `label-content-name-mismatch` on "Near here". The accessible name is now "Near here: sort by distance from <place>".

`apps/demo-web/tests/unit/must-requirements.test.tsx` checks the new name. The E2E run above, on `7b3658d`, includes both fixes.

### Browser checks with real providers (RUN-129, RUN-132)

[live-final-2026-12-01.md](../test-reports/live-final-2026-12-01.md), section G, ran Playwright and axe against a production build of `apps/demo-web` with the real API:

- **axe serious or critical:** 0 on 10 of 11 pages. Sign-up had 1 `color-contrast` finding (D-F6). It was fixed in `e7b9ecc` and re-checked as 0 in RUN-132.
- **Keyboard:** new trip has 25 tab stops and itinerary 30, each with 0 unlabelled and 0 without visible focus.
- **Mobile 375 px:** new trip and itinerary have `scrollWidth` 375 and `clientWidth` 375, so there is no horizontal scroll.
- **UI journey:** a Pushkar search showed "Ready: 87 places from OpenStreetMap", then Create & generate opened the itinerary 7.2 s after the click.
- **Labels after the fixes (RUN-132):** "More places from OpenStreetMap" replaced "Curated places not in your plan" (D-F3), "Free / unknown" appears 0 times (D-F4), neutral category pictures replaced stock photos (D-F5), and the "Live • staging API" badge is gone (D-F7).

Screenshots of these runs are listed in [13 UI/UX §6.7](13-ui-ux.md#67-screenshots-of-tripbook).

### What is still not verified

- **Not checked in RUN-129:** the explore page, the edit page, the profile page and a stop with a real Commons photo. RUN-129 predates the photo feature.
- **No recorded session:** screen-reader, real-device (IMP-703) and usability sessions (IMP-611, IMP-704).
- **Not verified in repo:** any production-only GUI result.

The manual checklist below therefore stays open, except where the rows above give a recorded result.

The sections below are the RUN-122B record, kept as history.

## Final frontend Playwright coverage

Paths are relative to [apps/demo-web/e2e](../../apps/demo-web/e2e/). The local inventory command
`FEATURES_DISABLED='!any_city_mode' NEXT_PUBLIC_FEATURES_DISABLED='!any_city_mode' npx playwright test --list`
reports `Total: 5 tests in 2 files`.

| Spec file | Journey / assertions | Tag or selector |
| --- | --- | --- |
| `smoke.spec.ts` | Web-origin `/health/ready` proxies readiness to the API and returns ready; landing page axe check; sign-in → dashboard → curated Sampleton trip → privacy acknowledgement → generation → itinerary | No explicit tag; `npx playwright test smoke.spec.ts` |
| `any-city.spec.ts` | Search Liveton → resolve/import → completed destination selected → generation → live itinerary labels, unknown prices and source attribution; Tinyham insufficient-data message, nearby Bigtown option and disabled Continue | `@live` in the describe title, selectable with `--grep @live`; both API/build switches must be ON or the describe is skipped |

[playwright.config.ts](../../apps/demo-web/playwright.config.ts) selects Desktop Chrome with a
configured viewport and reduced-motion preference, disables retries, rejects `test.only` in CI,
and retains failure traces. The CI job starts a production build with `next start`, uses the local
auth/database stack, `AI_PROVIDER=MOCK` and `LIVE_DATA_PROVIDER=FAKE`, and enables any-city mode.
`@live` names the any-city scenario; it does not establish real provider access or a hosted run.

## Executed final frontend result lines

Both workflow runs and their `demo-web` jobs concluded `success`. The staging job was skipped in
each run. The result lines are copied from the individual demo-web job logs, not from `apps/web`.

| E2E run / demo-web job | Tested revision | Exact result line |
| --- | --- | --- |
| [46416770340](https://github.com/het-lathiya/Group12/actions/runs/46416770340/job/141841366399) | `a118b15ac77f34a4b8a0e024422580c32dc6b964` | `5 passed (23.1s)` |
| [46422938449](https://github.com/het-lathiya/Group12/actions/runs/46422938449/job/141862490453) | `e9424c9be352dc67c53d273ec4503c029f2f7fd6` | `5 passed (26.2s)` |

[final-frontend-ci-summary.txt](../test-reports/course/final-frontend-ci-summary.txt) preserves
the timestamped test titles, result lines, source revisions and job URLs. Repeated executions
are not added together as independent acceptance cases. These runs precede RUN-122B's lint
comments and coverage-only configuration; this PR's CI separately verifies those changes.

## Axe pages, states and limits

The final frontend's [fixtures.ts](../../apps/demo-web/e2e/fixtures.ts) runs `AxeBuilder.analyze()`
with layout rules enabled after entry animations settle (with a bounded wait). It logs affected
nodes for serious/critical findings and asserts that the serious/critical list is empty. It does
not disable contrast, and it does not assert that moderate/minor findings are absent.

| Scanned page/state | Spec and result |
| --- | --- |
| `/` landing | Standalone landing axe test passed in both cited jobs |
| `/dashboard/` after sign-in | Curated smoke journey's axe assertion passed in both jobs |
| `/trips/new/` after curated selection | Curated smoke journey's axe assertion passed in both jobs |
| `/trips/new/` after live import completes | Any-city journey's axe assertion passed in both jobs |
| `/trips/<id>/itinerary/`, curated and live states | Both journeys' itinerary axe assertions passed in both jobs |

These successful assertions establish no serious/critical axe violations at those scanned
states. Sign-in/sign-up, profile, edit, explore, costs, summary, versions and insufficient-data
states have no direct axe assertion in these final-frontend specs. Screen-reader, keyboard-only,
zoom, real-device and hosted contrast checks remain manual work. Browser checks do not count
towards the separate [unit coverage measurement](05-unit-testing.md).

## Manual GUI checklist for demo-web

Unchecked means **not executed by RUN-122B**. Record tester, UTC timestamp, environment/candidate
SHA, provider/scenario, viewport/device, result and screenshot/defect link for each item. Kirtan's
deployment work is separate from this evidence update.

- [ ] `/`: landing navigation, readable text, focus order, reduced motion and narrow/wide layout.
- [ ] `/sign-up/` and `/sign-in/`: invalid input, duplicate-account messaging, sign-in return path,
      expired session and sign-out/back navigation; private content must not remain visible.
- [ ] `/dashboard/` and `/profile/`: empty/populated trips, create/reopen/delete actions, profile
      validation, saved currency/defaults, loading, error and retry states.
- [ ] `/trips/new/`: complete Where → When & who → Your vibe → Review with a curated destination;
      check date/adult validation, budget/currency, pace/interests and back-step preservation.
- [ ] With any-city ON, search/import a city; inspect progress, service-busy/error/retry messages,
      completed selection and attribution. Insufficient data must suggest a nearby city and keep
      Continue disabled. Repeat OFF to confirm the final frontend's switch behavior.
- [ ] `/trips/<id>/generate/` and `/itinerary/`: privacy acknowledgement, progress, retry, generated
      day/time order, source/price labels, warnings, guide citations and provider/fallback disclosure.
- [ ] `/itinerary/` and `/explore/`: day/pin/list selection, filters and place detail; blocked map
      tiles must leave the itinerary list usable. Check live attribution and unknown-price labels.
- [ ] `/edit/`: move, retime, remove, lock and add a stop from Explore; inspect saving feedback,
      focus/announcements, conflicts, recalculated costs and stale-plan recovery.
- [ ] `/costs/`, `/summary/` and `/versions/`: budget/contingency changes, incomplete-price warnings,
      summary/print, save/reopen/regenerate/restore and stale second-tab recovery; try another
      user's direct URLs with synthetic users.
- [ ] Rehearse timeout/quota/fallback states only with the approved MOCK scenario; verify the
      label or explicit rule-based option and preservation of existing trip/version data.
- [ ] Complete the final frontend journey with keyboard, the agreed screen reader, zoom and actual
      demo devices; check focus, contrast, responsive layout and all manual-only axe states above.

Editing, costs, versions, ownership and provider-failure journeys are not claimed as automated
demo-web coverage by the cited smoke/any-city specs. This checklist records the remaining work.

## Historical apps/web reference evidence

The earlier RUN-099 report used `77e52ba` and
[E2E 45678353192](https://github.com/het-lathiya/Group12/actions/runs/45678353192), conclusion
`success`; [baseline-ci-summary.txt](../test-reports/course/baseline-ci-summary.txt) preserves its
journey/map/edit/regression/provider results. Those tests remain under `apps/web/e2e/`, with their
own viewport projects and axe helpers. Their results do not establish execution of the final
frontend's screens. The [accessibility report](../test-reports/accessibility-sprint7.md) and
[gates](../progress/gates.md) retain their historical scope and outstanding manual evidence.
