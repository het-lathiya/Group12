# RUN-145 · TripBook tab icon and landing preview thumbnails

| Field | Value |
| --- | --- |
| Run id | RUN-145 · operator Nidhi |
| Part | favicon (multi-owner) |
| Record owner | Nidhi Chauhan |
| Status | PR_OPEN |
| Branch | `fix/favicon` |
| Base commit | `af77e8f77ba18bf8640b670766babd6741f49496` (`origin/main` when the branch was made) |
| Date | 3 December 2026 |

Only `apps/demo-web/**` and this record are touched. There is no backend, contract, migration, environment-variable, CSP or secret change.

## Files by owner

| Owner | Files | Change |
| --- | --- | --- |
| Manasvi Rathore | `apps/demo-web/app/icon.svg` (new), `apps/demo-web/app/apple-icon.png` (new), `apps/demo-web/app/favicon.ico` (deleted) | TripBook logo as the tab icon and the Apple touch icon |
| Manasvi Rathore | `apps/demo-web/app/page.tsx` | Landing preview thumbnails cropped to the illustration's icon tile |
| Krrish Kamani | `apps/demo-web/tests/unit/tab-icon.test.ts` (new), `apps/demo-web/tests/unit/landing-cards.test.tsx`, `apps/demo-web/e2e/smoke.spec.ts` | Tests |
| Nidhi Chauhan | `docs/progress/parts/RUN-145-favicon.md` | This record |

## Task 1 · Tab icon

- `Logo` in `components/ui.tsx` is a 32 px `rounded-xl` (12 px radius) `bg-coral` square with an 18 px white `travel_explore` Material Symbol.
- `--color-coral` in `app/globals.css` is `#c93816`. The shadow in `Logo` uses the older `rgba(255,90,54,…)`, but the fill comes from the theme, so the icon uses `#c93816`.
- `app/icon.svg`:
  - Shape: `viewBox="0 0 64 64"`, `rx="24"` (the same 12/32 ratio as the logo), filled `#c93816`.
  - Glyph: the `travel_explore` path from Material Symbols Outlined (`google/material-design-icons`, `symbols/web/travel_explore/materialsymbolsoutlined/travel_explore_24px.svg`, Apache License 2.0, noted in an SVG comment). It is white, centred and scaled to 60 % (38.4 of 64 units).
- `app/apple-icon.png`: 180 × 180 PNG rendered from the same SVG with `npx @resvg/resvg-js-cli` (run from outside the repository; not added as a dependency).
  - Square corners: the corner radius is removed for this render, because iOS applies its own mask and turns transparent corners black.
- `app/favicon.ico` deleted.
- Built HTML (`next build && next start`, `GET /`):
  - `<link rel="icon" href="/icon.svg?icon.3uhgg2mp5tpp-.svg" sizes="any" type="image/svg+xml"/>`
  - `<link rel="apple-touch-icon" href="/apple-icon.png?apple-icon.15dxkt50tz_xv.png" sizes="180x180" type="image/png"/>`
  - No `favicon` string in the page. `/favicon.ico` returns 404.
  - `grep -ri favicon` over `app`, `components`, `lib` and `public` finds nothing.
- Both icons were rendered to PNG and looked at.

## Task 2 · Landing preview thumbnails

Checked against the production build (`next build && next start -p 3145`, security headers from `next.config.ts` active) with headless Chromium (Playwright):

| Check | Result |
| --- | --- |
| Do the four `<img>` elements have a `src`? | Yes: `/illustrations/categories/sight.svg` (×3) and `food.svg` (1135 AD) |
| Do they load? | Yes: HTTP 200 `image/svg+xml`, `complete: true`, `naturalWidth: 640` |
| CSP or 404 errors in the console? | None. Only MapLibre/WebGL warnings. The CSP `img-src 'self' data: blob: https:` allows same-origin SVGs |

**Root cause:** a sizing problem, not a load failure.

- Since `d5f9b29`, the rows show the category illustrations instead of the unverified Unsplash photos. One of those photos, a Kerala canal, was shown as Panna Meena ka Kund.
- Each illustration is a 640 × 400 card: a pale coral gradient with a 176 px icon tile in the centre.
- The row drew it at `h-9 w-9 … object-contain p-1`. That is 28 px of content, so the card shrank to 28 × 17.5 px and the glyph to about 4 px. Each thumbnail looked like an empty pale box (screenshot before the fix).

**Fix (`app/page.tsx`):**

- The image sits in a `h-9 w-9 overflow-hidden rounded-lg bg-coral-wash` span (`data-testid="stop-thumb"`).
- The image is `h-full w-full object-cover scale-[2.25]`, which crops it to the centred icon tile. The camera and cutlery icons are now clearly visible (screenshot after the fix).
- No photo was added and no data was changed. `alt=""` stays, because the stop name and category are the row's text.
- The CSP is unchanged.

## Commands

| Command | Result |
| --- | --- |
| `cd apps/demo-web && npm run lint` | exit 0, no output from eslint |
| `npx tsc --noEmit` | exit 0, no output |
| `npm test` | `Test Files  19 passed (19)` · `Tests  287 passed (287)` |
| `npm run build` | `✓ Compiled successfully in 1507ms` |
| `npx vitest run tests/unit/landing-cards.test.tsx -t "RUN-145"` with the old `page.tsx` restored temporarily | `Tests  1 failed \| 19 skipped (20)` (the test catches the bug) |
| `BASE_URL=http://localhost:3145 npx playwright test e2e/smoke.spec.ts --grep "RUN-145"` against `next start` | `1 passed (418ms)` |
| `make demo-web-check` (repository root) | exit 0 · `Tests  287 passed (287)` · `✓ Compiled successfully in 534ms` |

## Acceptance

| Criterion | Status | How |
| --- | --- | --- |
| Tab icon is the TripBook logo (coral rounded square, white `travel_explore`) | verified | `tab-icon.test.ts` (coral read from `globals.css`, glyph path); rendered PNG looked at |
| Built HTML `rel="icon"` points to `icon.svg`, no `favicon.ico` anywhere | verified | `smoke.spec.ts` › "the tab icon is the TripBook logo…" against `next start`; `tab-icon.test.ts` › "the template favicon is gone…" |
| `apple-icon.png` 180 × 180 from the same SVG | verified | `tab-icon.test.ts` (PNG header); built HTML `apple-touch-icon sizes="180x180"` |
| Landing preview rows render an `<img>` with a non-empty `src` (the illustration) and `alt` | verified | `landing-cards.test.tsx` › "every stop row shows its category illustration…" |
| Root cause found and fixed without weakening the CSP | verified | Playwright check on the production build (above); `lib/security-headers.ts` untouched |

## Blockers, proposed decisions, open issues

- Blockers: none.
- Proposed decisions: none.
- Open issues:
  - The full e2e smoke suite needs the local stack and was not run. Only the new RUN-145 test was run against `next start`.
  - The `Logo` shadow uses the old coral `rgba(255,90,54,…)` rather than `#c93816`. It is cosmetic and was left unchanged.
