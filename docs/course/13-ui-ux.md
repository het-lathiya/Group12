# 13 UI/UX

| Item | Value |
| --- | --- |
| Course document | 13 of the IT314 set ([index](README.md)), IMD-221 |
| Owner | Manasvi Rathore |
| Final refresh | RUN-138, 2 December 2026, `main` at `7b3658d`. The deployed frontend is now `apps/demo-web`, named **TripBook** (IMD-225). §6 is rewritten for it: screens, flows, design tokens, wireframe-level layout and screenshots. §1 to §5 describe `apps/web`, which stays as the tested reference and the rollback target |
| Built from | `apps/web/app/`, `apps/web/components/`, `apps/web/app/globals.css`, [docs/guides/ui-design.md](../guides/ui-design.md) (IMD-118), [docs/guides/keyboard-map.md](../guides/keyboard-map.md), the IMP-513 and IMP-703 records, at `77e52ba` |

## 1. Screen inventory

Every route in `apps/web/app/`. Routes under `(app)` are wrapped by `app/(app)/layout.tsx`: `AuthGuard` → `AppShell` → page. The root `app/layout.tsx` wraps everything in `Providers` (`QueryClientProvider`, `Toaster`).

| Route | File | Purpose (from the file's own comment) | Component tree (main components) |
| --- | --- | --- | --- |
| `/` | `(public)/page.tsx` | Landing page (§7.5.1). Public, no API call | `AppShell` → `Button`, `Link` (sign-in, sign-up) |
| `/sign-in` | `(public)/sign-in/page.tsx` | Sign-in (§7.5.2); the form streams in behind `Suspense` | `AppShell` → `Suspense` → `SignInForm` → `AuthCard`, `Input`, `PasswordInput`, `Label`, `FieldError`, `Button` |
| `/sign-up` | `(public)/sign-up/page.tsx` | Sign-up (§7.5.2) | `AppShell` → `Suspense` → `SignUpForm` → `AuthCard`, `Input`, `PasswordInput`, `FieldError`, `Button` |
| `/auth/callback` | `auth/callback/route.ts` | Route handler, not a page: the Supabase confirmation-email link lands here (§7.2, §7.5.2) | none |
| `/dashboard` | `(app)/dashboard/page.tsx` | New trip, Open latest (API-09) and the traveller's trips (API-08) as cards with actions; archived trips only behind Show archived (FR-012 to FR-015) | `TripCard` → `TripActionsMenu`; `EmptyState`, `ErrorState`, `LoadingSkeleton`, `Button` |
| `/profile` | `(app)/profile/page.tsx` | Name, home currency and defaults (FR-004; API-03, API-04) | `ProfileForm` → `ChipMultiSelect`, `SegmentedChoice`, `Field`; `ErrorState`, `LoadingSkeleton` |
| `/trips/new` | `(app)/trips/new/page.tsx` | Trip wizard (§7.5.4); `?draft=<trip id>` reopens a saved draft (FR-013, IMP-410) | `TripWizard` → `TripStepper`; steps `TripDetailsStep` (→ `CitySearch`, `ChipMultiSelect`, `Field`), `PreferenceForm` (→ `SegmentedChoice`, `ChipMultiSelect`), `PlacesStep`, `ReviewStep`; `BudgetSettingsForm`, `LiveAttribution` |
| `/trips/{tripId}/edit` | `(app)/trips/[tripId]/edit/page.tsx` | The same wizard on an existing trip (FR-011) | `TripWizard editId` |
| `/trips/{tripId}/explore` | `(app)/trips/[tripId]/explore/page.tsx` | Active places of the destination from API-16, each with its source and verification status (FR-016) | `PlaceFilterBar`, `PlaceCard` (→ `SourceBadge`), `PlaceDetailDrawer` (→ `Dialog`, `SourceBadge`), `SavedPlacesPanel`, `TierBadge`, `LiveAttribution` |
| `/trips/{tripId}/generate` | `(app)/trips/[tripId]/generate/page.tsx` | Starts one generation (API-22) and keeps its ID in `?generation=` so a reload resumes polling (FR-024, FR-025) | `PrivacyNotice`, `GenerationProgress` (→ `PausedAiNotice`, `ErrorState`), `Button` |
| `/trips/{tripId}/itinerary` | `(app)/trips/[tripId]/itinerary/page.tsx` | Day-wise itinerary; day tabs below 768 px; the map loads on the client only (IMP-508) | `FallbackNotice`, `StalePlanBanner`, `WarningsPanel`, `Tabs`, `DayColumn` → `ItineraryItemCard` → `MoveControls`, `ItemEditor`, `AlternativesDialog`, `ItemSources`, `AiBadge`, `SourceBadge`; `PlacePicker` (→ `PlaceCard`); `MapPanel` (→ `MapListFallback`); `GenerationProgress`, `ConfirmDialog`, `TierBadge`, `LiveAttribution` |
| `/trips/{tripId}/costs` | `(app)/trips/[tripId]/costs/page.tsx` | Daily and category costs and budget settings (API-33, API-34); with `any_city_mode` ON it also reads the trip and API-79 (A2 §9.2) | `BudgetAlert`, `CostBreakdown` (→ `SourceBadge`), `BudgetSettingsForm`, `SourceBadge`, `TierBadge`, `LiveAttribution` |
| `/trips/{tripId}/summary` | `(app)/trips/[tripId]/summary/page.tsx` | API-35 as a printable page; Print uses the browser (IMP-609) | `PrintLayout` (→ `AiBadge`, `SourceBadge`), `LiveAttribution` |
| `/trips/{tripId}/versions` | `(app)/trips/[tripId]/versions/page.tsx` | History, Save version and Restore (API-36 to API-38, IMP-610) | `VersionList` (→ `ConfirmDialog`), `Input`, `Label`, `Button` |

Shared state components in `components/states/`: `EmptyState`, `ErrorState`, `LoadingSkeleton` and `ConfirmDialog` (IMP-104, IMP-412). The browser calls the API only through `lib/api/client.ts` and the query hooks in `lib/api/queries.ts`. Any-city calls use `lib/api/anyCityClient.ts`.

## 2. Navigation flow

`AppShell` (`components/shell/AppShell.tsx`) shows the links Trips (`/dashboard`) and Profile (`/profile`). Inside a trip it also shows Itinerary, Costs, Explore, Summary and Versions; Versions appears only when the `versions` switch is on. `AuthGuard` sends a signed-out user to `/sign-in` with `next`.

```mermaid
flowchart TD
    landing["/ landing"] --> signin["/sign-in"]
    landing --> signup["/sign-up"]
    signup -->|confirmation email| callback["/auth/callback"]
    callback --> dashboard
    signup -->|signed in| dashboard["/dashboard"]
    signin -->|next or default| dashboard
    guard{{AuthGuard: no session}} -->|redirect with next| signin
    dashboard -->|New trip| wizard["/trips/new"]
    dashboard -->|draft card| wizardDraft["/trips/new?draft=id"]
    dashboard -->|Open latest, trip card| itinerary
    dashboard --> profile["/profile"]
    wizard --> generate["/trips/id/generate"]
    wizardDraft --> generate
    generate -->|completed| itinerary["/trips/id/itinerary"]
    generate -->|failed, Edit trip| wizardDraft
    itinerary <--> costs["/trips/id/costs"]
    itinerary <--> explore["/trips/id/explore"]
    itinerary <--> summary["/trips/id/summary"]
    itinerary <--> versions["/trips/id/versions"]
    itinerary -->|edit trip settings| edit["/trips/id/edit"]
    edit --> itinerary
```

![Rendered diagram: 2. Navigation flow](img/13-ui-ux-flowchart-1.png)

## 3. Design system notes

The binding guide is [docs/guides/ui-design.md](../guides/ui-design.md) (IMD-118). New or changed screens must follow it (the project rules §11).

### 3.1 Tailwind tokens

`apps/web/app/globals.css` imports Tailwind (`@import "tailwindcss"`), `tw-animate-css` and `shadcn/tailwind.css`. It defines the colour tokens on `:root` as oklch values, each commented with the guide's hex value. `@theme inline` maps them to Tailwind colour names. Components use only the token names (`bg-primary`, `text-muted-foreground`, `bg-success-soft`, `min-h-touch`), never raw colours, and a token change needs a guide update in the same pull request.

| Token group | Tokens (hex from the comments) |
| --- | --- |
| Base | `--background` #FAFAF9, `--foreground` #1C1917, `--card`, `--popover`, `--border` #E7E5E4, `--input` #948E89, `--ring` #0F766E, `--overlay` |
| Brand | `--primary` #0F766E, `--primary-hover` #115E59, `--secondary` #F0FDFA, `--secondary-foreground` #134E4A, `--muted` #F5F5F4, `--muted-foreground` #57534E, `--accent` |
| Destructive | `--destructive` #B91C1C, `--destructive-soft` #FEF2F2, `--destructive-soft-hover` #FEE2E2 (IMD-183) |
| Semantic soft pairs | `--success-foreground` #15803D / `--success-soft` #F0FDF4, `--warning-foreground` #B45309 / `--warning-soft` #FFFBEB, `--info-foreground` #1D4ED8 / `--info-soft` #EFF6FF, `--ai-foreground` #6D28D9 / `--ai-soft` #F5F3FF |
| Shape | `--radius` 0.75rem |

### 3.2 Components

- **`components/ui/`** (shadcn/ui primitives): `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `skeleton`, `sonner` (toasts) and `tabs`.
- **`components/labels/`** (labels the product requires): `AiBadge` (AI-written notes), `SourceBadge` (price and data source labels), `TierBadge` and `LiveAttribution` (live tier and licence attribution, A2 §9).
- **Other areas**: `auth`, `costs`, `generation`, `itinerary`, `map`, `places`, `profile`, `shell`, `states`, `trips` and `versions`.

### 3.3 Content and data rules

- The browser displays what the API returns. It never computes prices, totals, times or travel gaps (the project rules §4 rule 5).
- Dates are written like "Sat 14 Nov", times in 24-hour form ("09:30") and durations like "1 h 30 min". There are no exclamation marks (ui-design.md §17).
- Every estimate carries a label (FR-117). AI-written text carries the AI badge (FR-035).

## 4. Accessibility

### 4.1 Rules (ui-design.md §16)

- WCAG 2.1 AA contrast for text, and 3:1 for component boundaries.
- Visible focus on every interactive element: a 2 px ring in the `ring` colour with a 2 px offset, on `focus-visible` only.
- Touch targets of at least 44 px.
- One `h1` per page, with headings in order.
- Progress is announced with `aria-live="polite"`. Only blocking errors use assertive announcements.
- Colour never carries meaning alone.

`AppShell` also has a skip link to the main content (`MAIN_CONTENT_ID`). Keyboard reordering of items uses `MoveControls` (IMP-409). The keyboard order of every screen is in [keyboard-map.md](../guides/keyboard-map.md).

### 4.2 Evidence

| Card | What exists | Status |
| --- | --- | --- |
| IMP-513 Keyboard and assistive-technology support | [IMP-513-whole-task.md](../progress/parts/IMP-513-whole-task.md) with its RUN-070b, RUN-071, RUN-071 contrast, RUN-071b and RUN-071c sections: warning severity headings, axe logging, the dashboard "Open latest" contrast, Button colour-only animation, and focus returning to the moved item's controls | merged; open item TC-382 screen-reader pass (with IMP-703) |
| IMP-703 Accessibility check on real devices and fixes | [IMP-703-prepare.md](../progress/parts/IMP-703-prepare.md): local RUN-083b runs of `make e2e ARGS='journey'` (4 passed) and `make e2e ARGS='keyboard'` (4 passed), with every `axe scan` line `[]` and no serious or critical violation. The report template is [accessibility-sprint7.md](../test-reports/accessibility-sprint7.md) | PARTIAL: device and screen-reader sessions (TC-382) not run; the report's sections 2 to 5 are empty |
| E2E checks | `apps/web/e2e/axe.ts`, `keyboard.spec.ts` (TC-374), `journey.spec.ts` (TC-383), `smoke.spec.ts` ("/dashboard fits the viewport" at 360 and 768 px, IMD-207) | run in CI by the E2E workflow |

## 5. Screenshots

Screenshots already in the repository:

| Screen | Files |
| --- | --- |
| App shell (IMP-104) | [1280 px](../progress/parts/IMP-104-whole-task-1280.png), [360 px](../progress/parts/IMP-104-whole-task-360.png) |
| Sign-up errors (IMP-109) | [360 px](../progress/parts/IMP-109-whole-task-signup-errors-360.png) |
| Trip wizard steps (IMP-212) | `docs/progress/parts/IMP-212-screens/`: [1-details-360](../progress/parts/IMP-212-screens/1-details-360.png), [1-details-1280](../progress/parts/IMP-212-screens/1-details-1280.png), [2-preferences-360](../progress/parts/IMP-212-screens/2-preferences-360.png), [2-preferences-1280](../progress/parts/IMP-212-screens/2-preferences-1280.png), [3-places-360](../progress/parts/IMP-212-screens/3-places-360.png), [3-places-1280](../progress/parts/IMP-212-screens/3-places-1280.png), [4-review-360](../progress/parts/IMP-212-screens/4-review-360.png), [4-review-1280](../progress/parts/IMP-212-screens/4-review-1280.png) |
| Generate page and read-only itinerary (IMP-213) | `docs/progress/parts/IMP-213-screens/`: [1-generate-idle-360](../progress/parts/IMP-213-screens/1-generate-idle-360.png), [1-generate-idle-1280](../progress/parts/IMP-213-screens/1-generate-idle-1280.png), [2-generate-running-360](../progress/parts/IMP-213-screens/2-generate-running-360.png), [2-generate-running-1280](../progress/parts/IMP-213-screens/2-generate-running-1280.png), [3-generate-completed-360](../progress/parts/IMP-213-screens/3-generate-completed-360.png), [3-generate-completed-1280](../progress/parts/IMP-213-screens/3-generate-completed-1280.png), [4-itinerary-360](../progress/parts/IMP-213-screens/4-itinerary-360.png), [4-itinerary-1280](../progress/parts/IMP-213-screens/4-itinerary-1280.png) |
| Privacy notice (IMP-305) | [1280 px](../progress/parts/IMP-305-privacy-screens/notice-1280.png), [360 px](../progress/parts/IMP-305-privacy-screens/notice-360.png) |
| Day-wise itinerary (IMP-309) | [1280 px](../progress/parts/IMP-309-day-view-screens/itinerary-1280.png), [375 px](../progress/parts/IMP-309-day-view-screens/itinerary-375.png) |
| Item sources (IMP-317) | [1280 px](../progress/parts/IMP-317-screens/item-sources-1280.png), [375 px](../progress/parts/IMP-317-screens/item-sources-375.png) |
| Local Gemini itinerary with "Sources (1)" (SG-3) | [sg3-local-gemini-itinerary.png](../progress/gates/sg3-local-gemini-itinerary.png) |

No screenshot is in the repository for: dashboard, profile, explore, costs, summary, versions, warnings panel, item editor, move controls, alternatives dialog, map, city search and import progress. These are **to be added at demo**.

## 6. TripBook: the final frontend `apps/demo-web` (IMD-225)

`apps/demo-web` is the team's design, deployed instead of `apps/web` when `<ENV>_WEB_APP_DIR=apps/demo-web` (IMD-225, [03 §9](03-system-design.md#9-web-tier-the-final-frontend-appsdemo-web-imd-225)). It is Next.js 16 with React 19, Tailwind CSS 4, `motion` and MapLibre GL. The browser calls only same-origin `/api/v1/...`, which `next.config.ts` rewrites to `API_ORIGIN`. Everything after sign-in comes from the API; the browser never computes prices, totals, times or travel gaps. Set-up is in [apps/demo-web/README.md](../../apps/demo-web/README.md).

### 6.1 Screens

| Route | File | What the traveller does | Main components |
| --- | --- | --- | --- |
| `/` | `app/page.tsx` | Landing page; when signed in, the header shows the account. Destination cards (for example Jaipur) start the any-city search for that city (`d5f9b29`) | `AppNav`, `Footer`, `Reveal`, `RotatingWord` |
| `/sign-in`, `/sign-up` | `app/sign-in/page.tsx`, `app/sign-up/page.tsx` | Email and password, magic link and reset; wrong credentials are shown in an alert | `AuthPage` (`components/auth.tsx`) |
| `/dashboard` | `app/(app)/dashboard/page.tsx` | Trips as cards; New trip, Open latest, duplicate, archive and restore, delete; archived trips behind a filter; draft trips reopen the wizard | `AuthGate`, `LoadingCards`, `Empty`, `ErrorBox` |
| `/profile` | `app/(app)/profile/page.tsx` | Name, home country and preferred currency (API-03, API-04) | `useProfile` |
| `/trips/new` | `app/(app)/trips/new/page.tsx`, `must-visit.tsx` | Four steps: **Where** (curated list or any-city search), **When & who**, **Your vibe** (interests, pace, must-visit places, accommodation type, step-free access), **Review**, then **Create & generate**. A draft can be saved from the dates step | `CitySearch`, `ImportProgress`, `LiveAttribution` |
| `/trips/{tripId}/generate` | `.../generate/page.tsx` | AI notice, then progress until the plan is saved; a fallback says "The AI was unavailable, so a rule-based plan was made." | `TypingDots`, `ErrorBox` |
| `/trips/{tripId}/itinerary` | `.../itinerary/page.tsx` | "Day-by-Day" plan with times, travel legs, labels, warnings, sources, map and "More to see" places; remove (with confirmation), lock, add, undo, regenerate | `TripHeader`, `TripMap`, `PlacePhoto`, `SourceBadge`, `PriceUnknown`, `Citations`, `LiveAttribution` |
| `/trips/{tripId}/explore` | `.../explore/page.tsx`, `place-details.tsx` | Search, category, price and distance filters, "Near here" sorting, map pins, place details with labelled hours, price, source and photo credit; add a place to a day | `TripMap`, `PlacePhoto`, `PhotoCredit` |
| `/trips/{tripId}/edit` | `.../edit/page.tsx` | Move, retime, change duration (15 to 480 min), remove and lock stops | `TripHeader` |
| `/trips/{tripId}/costs` | `.../costs/page.tsx` | Daily and category costs, budget, contingency and transport allowance; legend "curated = checked by our team · estimate · OpenStreetMap (not checked) · unavailable = price unknown" | `priceText` (`lib/price-label.ts`) |
| `/trips/{tripId}/versions` | `.../versions/page.tsx` | Save a named version, list and restore | `ErrorBox` |
| `/trips/{tripId}/summary` | `.../summary/page.tsx` | Printable day list with travel notes and photo credits; copy, print, duplicate | `PhotoRow` |

All `(app)` routes are wrapped in `AuthGate` (`components/shell.tsx`); trip routes also in `TripShell`, which loads the trip once. The trip id comes from the address bar (`lib/session.tsx` `useTripId`).

### 6.2 Navigation flow

`AppNav` has **My Trips**, **New Trip** and **Profile**. Inside a trip, `TripHeader` shows **Find places**, **Summary** and **Generate** or **Regenerate**, and the tabs **Day-by-Day**, **Explore**, **Edit**, **Costs**, **Versions** and **Summary**.

```mermaid
flowchart TD
    landing["/ landing"] -->|destination card| signin["/sign-in"]
    landing --> signup["/sign-up"]
    signin --> dash["/dashboard"]
    signup --> dash
    landing -->|signed in, destination card| newtrip
    dash -->|New Trip| newtrip["/trips/new: Where → When & who → Your vibe → Review"]
    dash -->|draft| newtrip
    dash -->|Open latest or trip card| itin
    dash --> profile["/profile"]
    newtrip -->|any-city ON, live city| imp[ImportProgress until Ready or not enough data]
    imp -->|Ready| newtrip
    imp -->|not enough data| near[Search the nearby city] --> newtrip
    newtrip -->|Create & generate| gen["/trips/id/generate"]
    gen -->|saved| itin["/trips/id/itinerary (Day-by-Day)"]
    itin <--> explore["/explore"]
    itin <--> edit["/edit"]
    itin <--> costs["/costs"]
    itin <--> versions["/versions"]
    itin <--> summary["/summary"]
    explore -->|add to a day| itin
```

![Rendered diagram: 6.2 Navigation flow](img/13-ui-ux-flowchart-2.png)

### 6.3 Design tokens

`app/globals.css` defines the tokens with Tailwind CSS 4 `@theme`. The type face is Plus Jakarta Sans (`next/font/google`, `--font-jakarta`), with Material Symbols Outlined for icons.

| Token | Value | Use |
| --- | --- | --- |
| `--color-canvas` | `#f8fafc` | Page background |
| `--color-card` | `#ffffff` | Cards |
| `--color-slate` | `#0f172a` | Headings and main text |
| `--color-body` | `#334155` | Body text |
| `--color-muted` | `#57637a` | Secondary text (AA 4.5:1 on canvas, sky and line) |
| `--color-line`, `--color-hair` | `#e2e8f0`, `#f1f5f9` | Borders and dividers |
| `--color-coral`, `--color-coral-deep`, `--color-coral-wash` | `#c93816`, `#b52603`, `#fff1ec` | Brand, primary buttons, saved map pins |
| `--color-mint`, `--color-mint-wash`, `--color-mint-line` | `#047857`, `#ecfdf5`, `#a7f3d0` | Success and "ready" badges |
| `--color-sky` | `#eff4ff` | Tab bar and chips |

Shared classes in the same file: `.card`, `.card-hover`, `.btn-primary`, `.btn-soft`, `.chip`, `.chip-active`, `.input` and `.label`. Animations are turned off under `prefers-reduced-motion: reduce`. The darker muted, coral and mint values come from the RUN-120B contrast fix (`1319aae`); `e7b9ecc` fixed the sign-in link contrast (D-F6). Unsaved explore map pins became slate `#475569` (7.6:1) in `cad31bb`.

### 6.4 Content and data rules in TripBook

- A plan carries one chip: **AI plan • provider** or **Rule-based plan**.
- Live places carry **OpenStreetMap** source badges and the **Data sources** footer, which lists OpenStreetMap (ODbL), Wikipedia and Wikivoyage (CC BY-SA 4.0).
- A missing price reads **Price unknown**. An OpenStreetMap tag price reads "OpenStreetMap (not checked)" (IMD-227).
- A photo is shown only with "Photo: {credit}, {licence} · Wikimedia Commons" (IMD-230). Otherwise a neutral category picture is shown, never a photo of another real place (D-F5 fix).
- The "More to see" strip of a live city is headed "More places from OpenStreetMap" (D-F3 fix).

### 6.5 Wireframe-level layout

| Screen | Layout (top to bottom) |
| --- | --- |
| Landing | `AppNav` · hero · "Choose, generate, then review" steps · "Destination inspiration" city cards · "What you can do" · "Start with your trip details" call to action · `Footer` |
| New trip | `AppNav` · step bar (4 steps) · one step card (Where: curated list and city search with import progress) · Back / Continue |
| Itinerary | `AppNav` · `TripHeader` (title, dates, travellers, budget, status, plan chip, actions, tabs) · day columns with stop cards (photo or category picture, time, duration, source and price badges, AI note, sources) and travel legs · map panel · warnings · "More to see" · Data sources footer |
| Explore | `TripHeader` · search and filters · place cards with photo · map with numbered pins · place details panel |
| Costs | `TripHeader` · totals and budget state · day and category breakdown with price labels · budget settings |

### 6.6 Accessibility evidence for TripBook

- The E2E smoke and any-city specs fail on any serious or critical axe finding. They scan landing, sign-up, dashboard, new trip (curated and live), itinerary (curated and live) and, since RUN-136, explore. The E2E run on `7b3658d` passed: [46884091633](https://github.com/het-lathiya/Group12/actions/runs/46884091633), job `demo-web`.
- RUN-129 ran axe on 11 production-build pages; only sign-up had 1 serious finding, which was fixed (D-F6, re-checked in RUN-132).
- Keyboard: 25 stops on new trip and 30 on itinerary, all labelled with visible focus. At 375 px there is no horizontal scroll.
- Details are in [07 GUI testing](07-gui-testing.md) and [09](09-non-functional-testing.md).

### 6.7 Screenshots of TripBook

Screenshots in the repository, from the RUN-129 production build of `apps/demo-web` (1 December 2026) and the RUN-132 re-check:

| Screen | File |
| --- | --- |
| Landing | [01-landing.png](../test-reports/live-final/01-landing.png) |
| Sign-in, wrong password | [02-sign-in-wrong-password.png](../test-reports/live-final/02-sign-in-wrong-password.png) |
| Dashboard | [03-dashboard.png](../test-reports/live-final/03-dashboard.png) |
| New trip: any-city search | [04-new-trip-any-city-search.png](../test-reports/live-final/04-new-trip-any-city-search.png) |
| New trip: import progress, review | [05-import-progress.png](../test-reports/live-final/05-import-progress.png), [05b-new-trip-review.png](../test-reports/live-final/05b-new-trip-review.png) |
| Generate | [06-generate.png](../test-reports/live-final/06-generate.png) |
| Itinerary of a live city, badges and footer | [07-itinerary-live-badges-footer.png](../test-reports/live-final/07-itinerary-live-badges-footer.png) |
| Costs (live, curated Ahmedabad) | [08-costs.png](../test-reports/live-final/08-costs.png), [08b-costs-ahmedabad-curated.png](../test-reports/live-final/08b-costs-ahmedabad-curated.png) |
| Versions, summary | [09-versions.png](../test-reports/live-final/09-versions.png), [10-summary.png](../test-reports/live-final/10-summary.png) |
| Mobile 375 px: new trip, itinerary | [11-mobile-new-trip.png](../test-reports/live-final/11-mobile-new-trip.png), [12-mobile-itinerary.png](../test-reports/live-final/12-mobile-itinerary.png) |
| After the fixes (RUN-132) | [recheck-rule-based-itinerary.png](../test-reports/live-final/recheck-rule-based-itinerary.png), [recheck-groq-itinerary.png](../test-reports/live-final/recheck-groq-itinerary.png), [recheck-live-itinerary-heading-prices.png](../test-reports/live-final/recheck-live-itinerary-heading-prices.png) |

These screenshots predate the RUN-136 changes of 2 December: place photos with credits, the landing destination cards and the explore contrast fixes. No screenshot is in the repository for explore, edit, profile, place details or a stop with a Commons photo. **Screenshots added in RUN-140.**
