# GUI testing

RUN-122B · IMD-225 · owner: Krrish. The final frontend is `apps/demo-web`; `apps/web` remains the
tested reference. Browser results below were retrieved from the cited E2E jobs during this run.
No local full E2E run or hosted manual session was performed for this evidence update.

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
