# RUN-142 · Landing destination photos for Udaipur and Varanasi

| Field | Value |
| --- | --- |
| Run id | RUN-142 · Sprint 8 · operator Nidhi |
| Part | landing-photos (multi-owner) |
| Record owner | Nidhi Chauhan |
| Status | PR_OPEN |
| Branch | `fix/landing-photos` |
| Base commit | `3ef57f4b276ff2a927396db67a4f6d570e3350cb` (`origin/main` when the branch was made) |
| Date | 3 December 2026 |

Only `apps/demo-web/**` and this record are touched. There is no backend, contract, migration, environment-variable or secret change.

## Problem

In `apps/demo-web/lib/data.ts`, the `destinations` entries for Udaipur and Varanasi had `img: null`. The landing cards under "Choose a city in the planner" showed an icon for them instead of a photo.

## Files by owner

| Owner | Files | Change |
| --- | --- | --- |
| Manasvi Rathore | `apps/demo-web/lib/data.ts` | Commons photos, alt text and `credit` for Udaipur and Varanasi. New `LandingDestination` type with an optional `credit` for every entry |
| Manasvi Rathore | `apps/demo-web/components/destination-card.tsx` (new), `apps/demo-web/app/page.tsx` | The landing card moved into `DestinationCard`. Adds the credit caption and the icon fallback when the image fails to load |
| Krrish Kamani | `apps/demo-web/tests/unit/landing-cards.test.tsx` | New and updated tests |
| Nidhi Chauhan | `docs/progress/parts/RUN-142-landing-photos.md` | This record |

## Photos (found through the Commons API)

Request: `commons.wikimedia.org/w/api.php`, `action=query`, `prop=imageinfo`, `iiprop=url|size|extmetadata`, `iiurlwidth=800`, with the User-Agent `TripBook course project (https://github.com/het-lathiya/Group12)`. Candidates came from `generator=search` in the File namespace. Each chosen file's title, description and categories were checked, and the thumbnail was opened and looked at.

| City | Commons file page | Author | Licence | Original size | Description and categories (from extmetadata) |
| --- | --- | --- | --- | --- | --- |
| Udaipur | <https://commons.wikimedia.org/wiki/File:20191207_City_Palace,_Udaipur,_1422_7187.jpg> | Jakub Hałun (own work) | CC BY-SA 4.0 | 3723 × 2475, landscape | "City Palace over Lake Pichola in Udaipur". Category "Lake views of City Palace (Udaipur)" |
| Varanasi | <https://commons.wikimedia.org/wiki/File:Dashashwamedh_Ghat,_Ganga,_Varanasi.jpg> | Ravi Raj Gupta (own work) | CC BY-SA 4.0 | 6016 × 4000, landscape | "Dashashwamedh Ghat before evening Aarti(Prayer), Ganga, Varanasi". Categories "Ganga Aarti at Dashashwamedh Ghat", "Ghats in Varanasi at night", "Boats on the Ganges River in Varanasi" |

Alt text:

- Udaipur: "The City Palace over Lake Pichola in Udaipur".
- Varanasi: "Dashashwamedh Ghat on the Ganges in Varanasi at dusk, with rowing boats in front".

**Thumbnail width: 960 px, not 800 px.** For `iiurlwidth=800`, the API now returns a 960 px thumbnail on `thumb.wikimedia.org` (Wikimedia's standard thumbnail sizes). The 800 px URL on `upload.wikimedia.org` returns HTTP 400 for both files. The 960 px URL on `upload.wikimedia.org` returns HTTP 200 `image/jpeg` for both:

- Udaipur: 960 × 638, 183 348 bytes.
- Varanasi: 960 × 638, 108 514 bytes.

`img` therefore uses the 960 px URL on `upload.wikimedia.org`. It is still at least 800 px wide and keeps the `upload.wikimedia.org` host required by the run prompt and IMD-230.

## What changed

- **Data:** `credit` is `{ author, licence, page }`. It is optional for all entries. Only Udaipur and Varanasi have one, because the other cards use Unsplash photos that already have checked alt text.
- **Card:** a credited photo shows "Photo: {author}, {licence} · Wikimedia Commons" in a strip at the **top** of the card, so the city name at the bottom stays uncovered:
  - Colours: white text on `bg-slate/80`.
  - Link: the whole caption links to the Commons file page and opens in a new tab, with screen-reader text saying so.
  - Placement: the caption is a sibling of the card's button, not inside it, because a link inside a button is invalid HTML and cannot be reached by keyboard.
- **Load failure:** `onError` swaps the image back to the existing icon visual and hides the credit.
- **Images config (step 4):** `next.config.ts` already sets `images: { unoptimized: true }` in both modes, so Next.js needs no `remotePatterns`. No Content-Security-Policy is set anywhere in `apps/demo-web` (searched for `Content-Security` and `img-src`). The itinerary photos load from `upload.wikimedia.org` the same way. No change was needed.

## Commands

| Command | Result |
| --- | --- |
| `cd apps/demo-web && npm ci --no-audit --no-fund` | `added 497 packages in 5s` |
| `npx vitest run tests/unit/landing-cards.test.tsx` | `Tests  19 passed (19)` |
| `npm run lint` | exit 0, no output from eslint |
| `npx tsc --noEmit` | exit 0, no output |
| `npm test` | `Test Files  17 passed (17)` · `Tests  278 passed (278)` |
| `npm run build` | exit 0 (static pages listed) |
| `make demo-web-check` (repository root) | exit 0 · `Tests  278 passed (278)` · `✓ Compiled successfully in 1816ms` |

## Acceptance

| Criterion | Status | How |
| --- | --- | --- |
| Udaipur and Varanasi cards render an `<img>` with non-empty alt and an `upload.wikimedia.org` source | verified | `landing-cards.test.tsx` › "the /Udaipur/ card…" and "the /Varanasi/ card…" |
| Credit caption "Photo: {author}, {licence} · Wikimedia Commons" links to the file page, sits outside the button and does not hold the city name | verified | Same tests (`href`, `target`, `rel`, not contained in the button) |
| Only credited photos show a caption | verified | "credits are shown only for credited photos" (2 links) |
| Icon fallback when `img` is null | verified | "shows the icon when there is no photo" |
| Icon fallback when the image fails to load, and the credit is hidden | verified | "swaps to the icon and drops the credit when the photo fails to load" (`fireEvent.error`) |
| Photos clearly show the city, are landscape, ≥ 800 px wide, with a free licence and a named author | verified | Commons extmetadata above; thumbnails opened and looked at |
| Caption contrast and position in a real browser | not verified | No browser screenshot taken in this run. White on slate at 80 % opacity is the same style as `PhotoCredit` in `components/place-photo.tsx` |

## Blockers, proposed decisions, open issues

- Blockers: none.
- Proposed decisions: none.
- Open issue: Wikimedia no longer serves 800 px thumbnails (see above). If the team wants a smaller file, the 640 px size used elsewhere in the repository would be lighter, but it is below the 800 px minimum in the run prompt.
