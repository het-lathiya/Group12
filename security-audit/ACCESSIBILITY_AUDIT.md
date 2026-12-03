# Accessibility audit

Audit date: 3 December 2026. Method: the automated axe-core checks that run inside the Playwright suites, plus their result on this branch. **No manual screen-reader or keyboard-only audit was done in this audit**, and automated tools find only part of WCAG 2.2 failures (roughly a third to a half), so this is not a WCAG conformance claim.

## Automated checks

| App | Where axe runs | Rule | Result on this branch (E2E 47062092186) |
| --- | --- | --- | --- |
| Deployed `apps/demo-web` | `e2e/fixtures.ts:49-56` `expectNoSeriousA11y`, called by the smoke and any-city specs | Serious and critical violations fail the test | `9 passed` |
| Reference `apps/web` | `e2e/axe.ts` `checkA11y` (critical fails, serious annotated) and `expectNoSeriousA11y` (TC-383: serious fails too), with layout rules on | Journey, map, itinerary-edit, auth to keyboard group | `4`, `8`, `8`, `12 passed` |
| Reference `apps/web` components | `tests/axe.ts` in Vitest component tests | jsdom axe rules (no layout) | Part of `376 passed` on `main` |

The new security headers did not change any page markup; the axe results above ran with the new CSP in place.

## Keyboard

The reference app has a keyboard E2E group (itinerary move controls without drag and drop, IMP-409), which passed. The deployed demo-web has no keyboard-only E2E spec.

## Not tested

| Check | Why not | Recommendation |
| --- | --- | --- |
| Screen reader pass (NVDA, VoiceOver) on sign-in, trip form, itinerary and map | Manual, needs a tester | One session per release on the deployed app |
| Keyboard-only pass of demo-web (focus order, visible focus, no traps in dialogs and the map) | No spec | Add a Playwright spec that tabs through the trip journey |
| Colour contrast in every theme state (hover, disabled, map labels) | axe checks rendered states only | Manual check of the design tokens |
| Zoom to 200% and 320 px reflow (WCAG 1.4.4, 1.4.10) | Not in the suites | Manual check |
| Map alternative (WCAG 1.1.1) | The day list is the text alternative to the map; not verified with a screen reader | Include in the screen reader pass |

## Findings

No automated accessibility failure was found. One gap is recorded: **A11Y-1 (Low)**: the deployed app has no keyboard-only journey test. Status: open.
