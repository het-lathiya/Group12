# Functionality audit

Audit date: 3 December 2026. This report says which user journeys were tested, how, and where. It is honest about the gap: **no signed-in journey was run against production in this audit**, because the audit had no test account and must not use a real user's account (audit rule). Signed-in journeys were run in CI against a local Supabase stack with the MOCK provider.

## How each journey was tested

| ID | Journey | Production (read-only, signed out) | CI on the local stack (MOCK provider) | Status |
| --- | --- | --- | --- | --- |
| FN-01 | Landing page loads, map tiles and fonts load | Loaded, 200; no console errors (before the CSP was added) | `demo-web` E2E smoke with axe | Pass |
| FN-02 | Sign-up, sign-in, sign-out (email and password) | Sign-in page loads, 200; not submitted | E2E `auth` group, `12 passed` in [E2E 46884091633](https://github.com/het-lathiya/Group12/actions/runs/46884091633) | Pass in CI; **not verified in production** |
| FN-03 | Google sign-in | Not tested | Not covered by E2E (needs a Google account) | **Not verified** |
| FN-04 | Sign-in redirect `next=` stays on the site | `/sign-in?next=//evil.example`, `next=https://evil.example` and `next=/\evil.example` answered 200 with the sign-in page; the redirect target is decided in the browser after sign-in, so the target could not be observed without signing in | Unit tests of the `next` sanitiser (backslash case fixed in PR #353) | Pass in unit tests; production redirect after sign-in not observed |
| FN-05 | Create a trip, generate a plan, see the saved plan | Not tested (signed in) | E2E `journey`, `4 passed` | Pass in CI |
| FN-06 | Edit the itinerary (move, retime, remove, add, lock, restore) | Not tested | E2E `itinerary-edit`, `8 passed`; API tests `711 passed` | Pass in CI |
| FN-07 | Provider failure, timeout and quota end in a labelled rule-based plan | Not tested | E2E `1 passed` each; API tests | Pass in CI |
| FN-08 | Any-city search and live import | Not tested | E2E `live`, `4 passed` (FAKE live data) | Pass in CI |
| FN-09 | Map of a day | Not tested | E2E `map`, `8 passed` | Pass in CI |
| FN-10 | Delete a trip | Not tested | API tests (`tests/api/`) | Pass in CI |
| FN-11 | Error pages and states (unknown route, expired session) | Unknown web route renders the not-found page; unknown API route answers 404 with the error envelope | Component tests | Pass |
| FN-12 | Pages after the new security headers (this branch) | Not deployed | Local production build of demo-web: landing, sign-in, map tiles and icon font load, no CSP violations in the console. E2E run 47062092186 on this branch: see [REMEDIATION_LOG.md](REMEDIATION_LOG.md) | See the remediation log |

The CI numbers are from the last full run on `main` (`7b3658d`, recorded in `docs/course/06-system-testing.md`). The application code has not changed since then except for this branch.

## Live system test with real keys

The team's earlier live runs (RUN-129, RUN-132) generated plans with real Gemini keys on a local stack. They found that the Groq model `openai/gpt-oss-20b` failed the schema on every call, so the chain ended in the labelled rule-based plan, and that the Gemini fallback model was not configured. Those runs were not repeated here, because each run costs provider quota (audit rule: ask before tests with external API cost).

## Gaps

- A team-owned test account on production is needed to run FN-02 to FN-10 against the live system. With one, the journeys can be repeated by hand or with the E2E specs pointed at production (read-only journeys first; check first that the specs do not reset data).
- Google sign-in (FN-03) needs a manual test with a team Google account.
