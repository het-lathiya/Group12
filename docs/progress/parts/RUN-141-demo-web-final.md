# RUN-141 · Google sign-in and demo-web final fixes (5 bugs)

| Field | Value |
| --- | --- |
| Run id | RUN-141 · Sprint 8 · operator Nidhi |
| Part | demo-web-final (multi-owner) |
| Record owner | Nidhi Chauhan |
| Status | PR_OPEN |
| Branch | `fix/demo-web-final` |
| Base commit | `cc76f9581e5586b20143d495a2f22abb58746bd0` (`origin/main` when the branch was made) |
| Date | 2 December 2026 |

The run prompt named `7b3658d` as `origin/main`. By the time the branch was made, `main` had moved to `cc76f95`. The only additions were the RUN-139 slide files (`docs/course/14-slides/**`) and its part record. None of these paths is touched here.

No backend, contract, migration, environment-variable or secret change. The `nextPath()` function body in `components/auth.tsx` is unchanged, so PR #347 rebases cleanly.

## Files by owner

| Owner | Files | Change |
| --- | --- | --- |
| Manasvi Rathore | `apps/demo-web/components/auth.tsx` | A: Google sign-in replaces the magic link |
| Manasvi Rathore | `apps/demo-web/app/page.tsx`, `apps/demo-web/components/map.tsx` (the `cooperativeGestures` option and the selected marker drawn on top) | Bug 1: landing preview map |
| Manasvi Rathore | `apps/demo-web/app/(app)/trips/new/page.tsx`, `apps/demo-web/components/anycity.tsx` | Bug 2: one Where field (IMD-233) |
| Manasvi Rathore | `apps/demo-web/app/(app)/dashboard/page.tsx` | A: Google account names in the greeting, through the bug 3 helper |
| Krrish Kamani | `apps/demo-web/lib/initials.ts` (new), `apps/demo-web/components/ui.tsx`, `apps/demo-web/app/(app)/profile/page.tsx` | Bug 3: initials |
| Krrish Kamani | `apps/demo-web/app/(app)/trips/[tripId]/itinerary/page.tsx`, `apps/demo-web/components/map.tsx` (the `MapHandle.focus` API) | Bugs 4 and 5 |
| Krrish Kamani | `apps/demo-web/tests/**`, `apps/demo-web/e2e/**` | All test changes |
| Het Lathiya | `docs/spec/DECISION_REGISTER.md` | IMD-232 and IMD-233 rows only |
| chaudhari kirtan sandipbhai | `docs/guides/deployment.md` | New §11 "Google sign-in provider" |
| Nidhi Chauhan | `docs/progress/parts/RUN-141-demo-web-final.md` | This record |

`components/map.tsx` is changed by two owners. It is split into two commits, each holding only its owner's hunks: Manasvi's in `c1d51c2` and Krrish's in `56a503a`.

## What changed, by item

### A. Google sign-in (IMD-232)

- **Before:** the sign-in and sign-up pages had "Continue with magic link" (`sendMagic`, `magic` and `magicBusy` state, `signInWithOtp`).
- **Change:** all of these are removed. "Continue with Google" calls `supabase().auth.signInWithOAuth` with provider `google` and `redirectTo` set to `window.location.origin + nextPath()`, using the existing client from `lib/api.ts`.
- **Button:**
  - Branding: the standard multicolour G as an inline SVG (`aria-hidden`), on a white button with a `#747775` border.
  - Accessible name: the visible text "Continue with Google". It has a focus ring and fits at 375 px (screenshot below).
  - While busy: the text reads "Redirecting to Google…". It is disabled while email sign-in is busy, and the email submit is disabled while Google is busy.
- **Errors:** an error from Supabase that contains "provider is not enabled" or "unsupported provider" shows "Google sign-in is not available right now. Use email and password." Any other error shows "Couldn't start Google sign-in. Try again, or use email and password." Both appear in the existing error area.
- **Provider check:** with the supabase-js browser flow, `signInWithOAuth` does not call the server. It only sends the browser to `/auth/v1/authorize`. A disabled provider would therefore show Supabase's raw JSON error page and never reach our error area. The minimum handling added is one `GET <SUPABASE_URL>/auth/v1/settings` with the public anon key. If `external.google` is `false`, the friendly message is shown and the page stays. If the check itself fails, the redirect goes ahead.
- **Session on return:**
  - Version: `@supabase/supabase-js` and `@supabase/auth-js` 2.120.0 (package-lock).
  - Defaults: `flowType: 'implicit'` and `detectSessionInUrl: true` (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js`).
  - What happens: the tokens come back in the URL fragment of the `next` page, and the client stores them when it initialises on that page. `useSession` already waits up to 3 s when callback parameters are present (`lib/session.tsx`).
  - Result: no PKCE `?code=` exchange is needed and no further handling was added.
- **Unchanged:** email and password, "Forgot?", FR-001 and FR-002.
- **Names:** where a name comes from `user_metadata`, the bug 3 helper falls back from `display_name` to `full_name`, then to `name` (Google). This applies in the header, profile and dashboard greeting.
- **Live:** the real Google flow is **not verified** until the operator confirms it after the dashboard setup (`docs/guides/deployment.md` §11, step 5).

### Bug 1: the landing "Illustrative preview" map was not interactive

- **Root cause:**
  1. `HeroDemo` re-rendered every 2.6 s, from an auto-cycling selection.
  2. Each render passed a new `pins` array, so the map removed and re-added its markers and called `fitBounds`. That threw away any drag or zoom within 2.6 s.
  3. The auto-selection also panned the map every 2.6 s.
  4. The two floating glass cards lay over the map and caught clicks.
  5. Plain wheel zoom captured page scrolling.
  6. No `interactive: false` or disabled handler existed.
- **Fix:**
  - The pins are memoised and labelled ("2. Panna Meena ka Kund"), and the auto-cycling is removed.
  - The map gets `cooperativeGestures` (Ctrl/Cmd + wheel to zoom, two-finger touch pan, pinch zoom). +/− and "Fit all" are unchanged.
  - The floating cards are `pointer-events-none`.
  - The stop rows are `type="button"` with `aria-pressed`, in a group named "Example stops".
  - A marker click selects its row; a row click selects and centres its marker.
  - The selected marker is drawn above overlapping markers: stops 1 to 3 share Amber Fort.
- **Tests:**
  - `tests/unit/landing-map.test.tsx`: stable pins with no auto-cycling; marker ↔ row selection; rows as buttons; cards are `pointer-events-none`.
  - `tests/unit/map.test.tsx`: cooperative gestures only when asked; zoom control added; no re-fit when re-rendered with the same pins; selected marker on top; Fit all.
  - `e2e/smoke.spec.ts` "the landing preview map and its stop list select each other".

### Bug 2: new-trip "Where" step simplified (IMD-233)

- **Root cause:** the step held two separate searches: a curated card grid with its own field, and the A2 "Any city (live data)" box with a heading and the long live-data paragraph.
- **Fix:** `DestinationSearch` in `components/anycity.tsx` replaces `CitySearch`. The step shows the heading "Where do you want to go?" and one search field, labelled by the heading.
  - **One list:** curated destinations whose names match come first. Selecting one sets the destination as the card did. Live Nominatim results follow, while `any_city_mode` is ON.
  - **Duplicates:** a curated city that Nominatim also returns is listed once.
  - **Live result:** selecting one starts the unchanged import flow (`resolveCity`, `ImportProgress`, errors, the daily-limit message).
  - **Attribution:** "Search by Nominatim · © OpenStreetMap contributors" shows only while live results are visible.
  - **Live note:** after a live city is chosen, one line reads "Live data from OpenStreetMap and Wikivoyage, not checked by our team; hours and prices may be unknown."
  - **Typing:** typing clears the earlier choice, so the field and the selection always agree.
  - **Landing prefill:** `?q=`, the chips and the destination cards still fill the field and search. A curated guess fills the field with that name and selects it. A landing city with no curated match is searched and a single clear match is opened, as before.
  - **Switch off:** with `any_city_mode` OFF the list is curated only and no search request is sent.
  - **Removed:** the curated card grid, the "ANY CITY (LIVE DATA)" box and heading, and the paragraph.
  - **Kept:** the "Anything the AI should know?" note field stays on the step. The landing chips prefill it, and the prompt did not list it for removal.
  - **Unchanged:** the When & who, Your vibe and Review steps.
- **Tests:**
  - `tests/unit/anycity.test.tsx`: only one field, no box or hint; curated matches first, then live; attribution only with live results; live note only after a live choice; daily limit; prefill searched; curated-only with the switch off.
  - `tests/unit/pages.test.tsx`: "shows only the heading and one destination field"; a typed choice is dropped.
  - `tests/unit/landing-cards.test.tsx` and `tests/unit/must-requirements.test.tsx` updated.
  - `e2e/smoke.spec.ts` and `e2e/any-city.spec.ts` use the new field and list names.

### Bug 3: avatar initials did not match

- **Root cause:** the header used the first two letters of the whole name ("Asha Rao" → "AS"). The profile page used the unsaved draft name or the full email. The two drifted apart while typing and for names of more than one word.
- **Fix:** `lib/initials.ts` exports two functions, used by the header (`components/ui.tsx`) and the profile page:
  - `displayName(profileName, user_metadata)`: the saved name, then `display_name`, `full_name`, `name`.
  - `initials(name, email)`: the first letters of the first two words, else the first two letters of the email local part, in upper case.
  - The profile avatar and name now use the saved name, so both avatars change together after saving.
- **Tests:** `tests/unit/initials.test.tsx` covers the helper cases and checks that the header and profile show the same initials, before and after saving, including a Google `full_name` and an email-only account. The `tests/unit/states-ui.test.tsx` header name is now "Account menu TT".

### Bug 4: itinerary overlap on scroll

- **Root cause:** the "More to see in <city>" strip (`Picks`, `lg:col-span-2`) sat in the page grid's second row, across both columns. The right column is `lg:sticky`, and a sticky item's containing block is the whole grid. So the right column stayed stuck while the full-width strip scrolled under it.
- **Fix:**
  - The strip and the data-sources footer move into the left column, which is `relative isolate min-w-0`. The strip keeps its own `overflow-x-auto` row.
  - The right column gets `relative z-10 bg-canvas` (solid background, own stacking level).
  - Dragged cards (`zIndex: 30`) stay inside the left column's stacking context.
- **Checked:**
  - Scratch Playwright script, mocked API, a 3-day itinerary with 12 stops and 10 picks, scrolled in 250 px steps.
  - Before (`cc76f95`): the strip overlapped the right column at 1280, 1440 and 1920 px.
  - After: no overlap at 375, 768, 1280, 1440 and 1920 px.
- **Tests:**
  - `tests/unit/pages.test.tsx` "keeps the picks strip inside the left column, apart from the sticky map column".
  - `e2e/smoke.spec.ts` checks at 1440 px that the strip and column bounding boxes do not overlap after scrolling.

### Bug 5: map "Focus" did nothing visible

- **Root cause:** Focus only called `scrollIntoView` on `stop-<id>`. The ids match: `Reorder.Item` renders `<li id="stop-<id>">`, checked in the unit test. But:
  - the map was not moved, because `selected` had not changed, so the pan effect did not run;
  - nothing on the card changed;
  - a collapsed day has no card to scroll to;
  - a stop on another day was not on the filtered map.
- **Fix:**
  - `TripMap` takes a `ref` with `MapHandle.focus(id)`: `flyTo` the marker at zoom 15 or more, with a brief marker ring.
  - `focusStop` selects the stop, switches the map filter to its day when another day is shown, and expands its collapsed day.
  - After the render that opened the day, it calls `focus`, scrolls the card to the centre, moves keyboard focus to it, and flashes the card (`bg-coral-wash ring-4`, `data-flash`) for 1.6 s.
  - Plan-check links use the same path. Marker clicks still select and scroll.
- **Tests:**
  - `tests/unit/pages.test.tsx`: Focus on a stop of a collapsed day while the map shows another day expands the day, switches the filter, calls the map focus, scrolls to `stop-item-2`, focuses and flashes the card, and ends the flash. A plan-check link uses the same focus.
  - `tests/unit/map.test.tsx` "focuses a stop".
  - `e2e/smoke.spec.ts`: Focus flashes a card.

## Commands and results

From `apps/demo-web` unless shown.

| Command | Result line |
| --- | --- |
| `npm ci` | `found 0 vulnerabilities` |
| `npm run lint` | exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `NO_COLOR=1 npx vitest run --coverage` (after the aria-controls fix) | `Test Files  16 passed (16)`; `Tests  264 passed (264)`; `Lines        : 79.58% ( 1290/1621 )` (floor 75.6%) |
| `npm run build` | `✓ Compiled successfully in 2.5s`; exit 0 |
| `make demo-web-check` (repository root) | exit 0; `found 0 vulnerabilities`; `Tests  263 passed (263)`; `✓ Compiled successfully in 694ms` |
| `npx playwright test e2e/smoke.spec.ts -g "Google\|landing preview\|landing and sign-up"` (`next dev` with the local Supabase auth URL and anon key) | `3 passed (17.5s)` |
| `npx playwright install chromium` | Chromium headless shell v1255 downloaded (the pinned `@playwright/test` needed it) |

Not run locally:

| Command | Reason |
| --- | --- |
| `make check` | operator fast mode; CI covers |
| The Playwright tests that need the API (`smoke.spec.ts` sign-in → new trip → itinerary, Jaipur card; `any-city.spec.ts`) | `uv` is not installed on the operator's machine, so the API cannot be started. They run in the E2E workflow on the pull request |

Scratch checks: two Playwright scripts in the operator's scratch folder, not committed. They used a fake local session and fixtures for every `/api/v1` call, against `next dev` builds of `cc76f95` (before) and this branch (after).

- **Itinerary overlap:** as stated under bug 4.
- **Focus:** before, no card flashed and the stop's card was missing because its day was collapsed. After: `flashed cards 1 | card top 358 of 900`.
- **Initials:** before, header `AS` and profile `AS` for "Asha Rao". After, `AR` and `AR`.
- **axe (serious or critical), at `/`, `/sign-in/`, `/sign-up/`, `/trips/new/` (with suggestions shown), `/trips/trip-1/itinerary/` and `/profile/`:** identical before and after. The only finding is one existing `aria-prohibited-attr` on the itinerary's "Locked stop" badge. That badge is a `span` with an `aria-label` and no role, shown only for a locked stop. It is not introduced here (see open issues).
- **Screenshots:** before and after PNGs of the landing preview (also 3 s after a drag), sign-in at 1440 and 375 px, the Where step, its suggestions, a chosen live city, the itinerary scrolled at 1440 px, Focus, and profile initials. They stay on the operator's machine. The repository does not hold them, because no screenshot path is in this run's file list.

## Acceptance

| Criterion | Status | How |
| --- | --- | --- |
| A: magic link removed from sign-in and sign-up; Google button with branding, busy text, disabled states and friendly errors | verified | `marketing-auth.test.tsx` (5 new tests), e2e "sign-in and sign-up offer Google and no magic link", 375 px screenshot |
| A: `signInWithOAuth` with provider google and `redirectTo` = origin + safe next path (`?next=`; `//evil` → `/dashboard/`) | verified | `marketing-auth.test.tsx` |
| A: session picked up on return | verified by code reading, not live | implicit flow and `detectSessionInUrl` in auth-js 2.120.0; `useSession` callback wait |
| A: real Google flow | not verified | needs the dashboard setup of deployment.md §11 and the operator's check |
| Bug 1: pan, +/−, pinch, Ctrl/Cmd + wheel, Fit all, marker ↔ row, keyboard rows, cards do not block clicks | verified | `landing-map.test.tsx`, `map.test.tsx`, local e2e, drag screenshot |
| Bug 2: one field, unified list, attribution only with live results, live note only after a live choice, prefill, next steps unchanged | verified | `anycity.test.tsx`, `pages.test.tsx`, `landing-cards.test.tsx`, `must-requirements.test.tsx` |
| Bug 3: one helper; header and profile match and update after save | verified | `initials.test.tsx` |
| Bug 4: no overlap at 375, 768, 1280, 1440, 1920 px | verified locally (scratch script); e2e at 1440 px added | the scratch script's overlap check; `smoke.spec.ts` (runs in CI) |
| Bug 5: Focus pans/zooms the map, scrolls to and highlights the card, expands the day, switches the day filter | verified | `pages.test.tsx`, `map.test.tsx` |
| Line coverage not below 75.6% | verified | 79.56% |
| axe: no new violations on touched pages | verified locally | the scratch axe comparison, before = after |
| No backend, contract, migration, env-var or secret change | verified | `git diff --stat origin/main..HEAD` touches only the files listed above |

## CI on the pull request (first push)

E2E run 46940904043, job demo-web: `1 failed` and `7 passed (41.4s)`. The failing test was "landing Jaipur card → sign in → new trip searches Jaipur", with `critical aria-valid-attr-value`. The Where input always had `aria-controls="destination-options"`, but that list exists only while suggestions show. My local axe pass had suggestions visible, so it missed this.

Fix: `aria-controls` is set only while the list exists (Manasvi, `components/anycity.tsx`). Krrish added a unit test, "points aria-controls at the suggestion list only while the list exists". A local axe re-check with the mocked API now passes on the empty Where step and with suggestions shown. All other CI and E2E jobs of that run passed: any-city, api, attribution, audit, demo-web (CI), e2e, guards, lint-types, live and unit.

## Blockers and open issues

- **Google live flow not verified.** It needs a Google OAuth web client and the Supabase Google provider (deployment.md §11). The operator must confirm it.
- **Screenshots** are local only (see "Scratch checks"). The pull request body lists them, and the operator attaches them.
- **Existing axe finding.** The itinerary "Locked stop" badge (`span aria-label` with no role) fails `aria-prohibited-attr` when a stop is locked. It exists on `main` as well. Proposed fix: give it `role="img"`, in a later change.
- **IMD-231 has no register row**, as RUN-138 already noted. This run adds IMD-232 and IMD-233 after IMD-230.

## Proposed decisions

None beyond IMD-232 and IMD-233, which the operator's prompt specified and Het records here.

## Step 2 (RUN-141.2): footer pages for Google sign-in publishing

- **Base:** `c8062a8` (this branch). Pushed to PR #351. No new pull request.
- **Root cause:** the footer's Privacy, Terms and Support were buttons that opened small in-page dialogs. There was no URL, so Google's OAuth consent screen had nothing to link to.

**Changes (Manasvi):**
- New public pages `/privacy/`, `/terms/` and `/support/`, in `apps/demo-web/app/{privacy,terms,support}/page.tsx`. They share a layout in `components/legal.tsx`: logo header with Sign in and Get started, then the content and the footer.
- The pages are static server components, so they need no sign-in and no API call.
- **Content, from the repository only:**
  - What is stored: account email and sign-in through Supabase Auth, including the email and name that Google sends; the profile; trips, itineraries and versions in the project database.
  - Outside services: Supabase Auth and Google sign-in; Gemini with Groq as backup; OpenStreetMap through Nominatim and Overpass, plus OpenFreeMap tiles; Wikivoyage, Wikipedia and Wikimedia Commons; OpenRouteService.
  - What TripBook does not do: no payments, bookings or live prices (IMD-46); data is not sold or shared beyond these services.
  - About the service: a course project of Group 12, IT314, Autumn 2026-27, which may be taken offline after the evaluation.
  - Contact and account deletion: https://github.com/het-lathiya/Group12/issues.
  - No company name, address or other legal claims.
- **Footer** (`components/ui.tsx`): the three items are now links in a navigation named "Information". The old dialogs and their texts are removed.
- **Sign-in and sign-up** (`components/auth.tsx`): under the Google button, "By continuing you agree to the Terms and Privacy." with both words linked.

**Tests (Krrish):**
- `tests/unit/legal-pages.test.tsx`: each page renders its heading, the contact link and the footer, and has no company or booking text. The Privacy page lists what is stored, the services and what TripBook does not do.
- `tests/unit/states-ui.test.tsx`: the footer links point to the pages; this replaces the dialog test.
- `tests/unit/marketing-auth.test.tsx`: the agreement line sits under the Google button on both pages.
- `e2e/smoke.spec.ts`: "Privacy, Terms and Support are public pages linked from the footer and sign-in" checks a 200 response, the heading, the contact link and axe on each page, then follows the footer link and the sign-in link.

**Commands (from `apps/demo-web`):**

| Command | Result line |
| --- | --- |
| `npm run lint` | exit 0 |
| `npx tsc --noEmit` | exit 0 |
| `NO_COLOR=1 npx vitest run --coverage` | `Test Files  17 passed (17)`; `Tests  270 passed (270)`; `Lines        : 79.62% ( 1286/1615 )` |
| `npm run build` | `✓ Compiled successfully in 2.1s`; routes `○ /privacy`, `○ /support`, `○ /terms` (static) |
| `npm run build:static` | exit 0; `out/privacy/index.html`, `out/terms/index.html`, `out/support/index.html` written |
| `make demo-web-check` (repository root) | exit 0; `found 0 vulnerabilities`; `Tests  270 passed (270)`; `✓ Compiled successfully in 2.4s` |
| `npx playwright test e2e/smoke.spec.ts -g "Privacy, Terms\|Google\|landing preview\|landing and sign-up"` (local `next dev`) | `4 passed (17.3s)` |
| axe, all impact levels (scratch script, local `next dev`) | `/privacy/ 200 no violations`; `/terms/ 200 no violations`; `/support/ 200 no violations`; `/sign-in/ 200 no violations` |

**Note on the tests:** without the app's `trailingSlash` setting, `next/link` in Vitest renders `/terms` rather than `/terms/`. The unit tests check that form. The build and the e2e check use the real `/terms/` URLs.
