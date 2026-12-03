# RUN-147 · Input validation hardening

| Field | Value |
| --- | --- |
| Run id | RUN-147 · operator Nidhi |
| Part | input-validation (multi-owner) |
| Record owner | Nidhi Chauhan |
| Status | PR_OPEN |
| Branch | `fix/input-validation` |
| Base commit | `8843f62a5365e9a35b40e592732247ca808fb080` (`origin/main` when the branch was made, contains #366) |
| Date | 3 December 2026 |

Sign-up, sign-in, password reset, email confirmation, trip dates, budgets and profile fields get stricter rules. The API stays the authority. The browser rules match the API and the production Supabase Auth settings.

- No API shape, table, migration, error code or environment variable changes. Only new 422 cases appear, in the existing error envelope and on existing field names.
- `make openapi-check` passes without regeneration: no schema text changed.
- Nothing under `infra/`, `.github/` or `apps/demo-web/Dockerfile` is touched.

## Files by owner

| Owner | Files | Change |
| --- | --- | --- |
| Manal Patel | `apps/api/app/trips/domain.py`, `apps/api/app/trips/service.py`, `apps/api/app/budget/schemas.py`, `apps/api/tests/conftest.py`, `apps/api/tests/unit/trips/test_trip_validation.py`, `apps/api/tests/unit/trips/test_trip_today.py` (new), `apps/api/tests/unit/budget/test_settings_limits.py` (new), `apps/api/tests/api/test_trips.py`, `apps/api/tests/api/test_costs.py` | Start date not in the past; budget and budget-settings limits; tests |
| Het Lathiya | `apps/api/app/auth/service.py`, `apps/api/app/auth/iso_codes.py` (new), `apps/api/tests/unit/auth/test_profile_rules.py` (new), `docs/spec/DECISION_REGISTER.md` (IMD-234) | Profile rules; decision row |
| Mohammad Junaid Kureshi | `apps/api/tests/api/test_me.py`, `docs/course/06-system-testing.md` | Profile API tests; black-box rows |
| Manasvi Rathore | `apps/demo-web/lib/validation.ts` (new), `apps/demo-web/app/(app)/profile/page.tsx` (details form), `apps/demo-web/app/(app)/trips/new/page.tsx`, `apps/demo-web/app/(app)/trips/[tripId]/costs/page.tsx` | Shared browser rules; profile details; wizard and budget-settings guards |
| Krrish Kamani | `apps/demo-web/components/auth.tsx`, `apps/demo-web/app/(app)/profile/page.tsx` (password form, which also completes a reset link), `apps/demo-web/tests/**`, `apps/demo-web/e2e/fixtures.ts` | Email, password and confirmation flow; tests |
| chaudhari kirtan sandipbhai | `supabase/config.toml`, `docs/guides/deployment.md` (section 12), `apps/web/e2e/fixtures/users.ts` | Local password rules; dashboard settings; E2E passwords that meet them |
| Nidhi Chauhan | `docs/progress/parts/RUN-147-input-validation.md` | This record |

## Rules, before and after

| # | Rule | Before | After |
| --- | --- | --- | --- |
| 1 | Email (browser: sign-up, sign-in, reset) | `^[^\s@]+@[^\s@]+\.[^\s@]+$` on the trimmed value. Message "Enter a valid email." | The value is trimmed and lower-cased. Local part: `a-z 0-9 . _ % + -`, 1–64 characters, no dot at the start or end, no `..`. Domain labels: letters, digits and inner hyphens; at least one dot; TLD 2–24 letters; at most 254 in total. Gmail and Googlemail: local part 6–30 characters, letters, digits and dots only. Twelve typo domains show "Did you mean name@gmail.com?" with a clickable fix and block submit. Message "Enter a valid email address." |
| 2 | Password (sign-up, profile change, reset completion) | Sign-up and profile: at least 8 characters. A strength meter on sign-up | 8–72 characters (and at most 72 UTF-8 bytes, the bcrypt limit); a lowercase letter, an uppercase letter, a digit and a symbol from ``!@#$%^&*()_+-=[]{};':"\|<>?,./`~``; no leading or trailing space; must not contain the email or its local part (any case). A live four-item checklist sits under the field and each item turns green when met. Supabase's own message is shown if it still rejects a password. Sign-in keeps its old 8-character check, because existing passwords may predate the rule |
| 3 | Email confirmation | "Account created. Check your email to confirm it, then sign in." Raw Supabase messages otherwise | "Account created. Check your email (and Spam) to confirm it, then sign in." with **Resend confirmation email**: `auth.resend({ type: "signup", email, options: { emailRedirectTo: origin + "/dashboard/" } })`, disabled for 60 s after each send, sign-up included. "Email not confirmed" becomes "Confirm your email first — check your inbox and Spam." with the same button. "Error sending confirmation email" becomes "We couldn't send the confirmation email right now. Try again in a minute." "User already registered" gets the same answer as a new account |
| 4 | Trip start date (API) | Only end ≥ start and at most 14 days | Also on create, and on patch when `start_date` or `end_date` is sent **and the dates change**: `start_date` ≥ today in the destination's time zone (UTC if it has none or an unknown one). Otherwise 422 `start_date` "Start date cannot be in the past." Resending the stored dates, or a title-only patch, keeps an old trip editable |
| 5 | Budget (API and browser) | Trip budget > 0; settings ≥ 0 | Trip budget at most 10,000,000.00: "Budget can be at most 10,000,000." Settings at most 1,000,000.00 each: "Transport allowance per day can be at most 1,000,000." and "Stay budget per night can be at most 1,000,000." The costs page and the wizard check the same limits. Recorded as IMD-234 |
| 6 | Profile (API and browser) | Country `^[A-Z]{2}$`; currency `^[A-Z]{3}$`; display name 1–60 after trimming | Country must be in the embedded ISO 3166-1 alpha-2 list (249 codes): "Enter a valid two-letter country code, such as IN." Currency must be in the embedded active ISO 4217 list (164 codes; no metals, SDR, test codes or withdrawn codes). The server has no list of its own and the profile select offers INR, USD, EUR and GBP, all of which are in that list. Display name: 1–60 after trimming, at least one letter (any script), no control characters, no `<` or `>`: "Display name must contain letters (1 to 60 characters)." |

Choices made where the prompt left room:

- **Local-part check in the password rule:** it applies from 3 characters. With a 1-character local part such as `a@x.com`, it would otherwise ban every password that contains the letter.
- **Leading or trailing space:** this rule has its own message, "Password must not start or end with a space."
- **Patch rule:** it applies only when the dates sent differ from the stored ones. This satisfies both "when start_date or end_date is sent" and "trips whose dates are not changed stay editable" for a wizard that resends every field.
- **Test clock:** `today_in` is a function in `trips/service.py`. An autouse fixture in `tests/conftest.py` pins it to 2026-11-20. Without the pin, the roughly 20 API and authz tests that create trips on 2026-12-04 would start failing on 5 December. Tests of the rule pin their own day.
- **Local config and E2E passwords:** `supabase/config.toml` now requires the same password classes, so both E2E suites' generated passwords change from `pw-<uuid>` to `Pw-<uuid>`. The uppercase P is added, and the UUID version digit `4` guarantees a digit. Local email confirmation stays off.

## Commands

| Command | Result |
| --- | --- |
| `make lint` | `All checks passed!` · `302 files already formatted` · apps/web eslint clean · `All matched files use Prettier code style!` |
| `make typecheck` | `Success: no issues found in 144 source files` · apps/web `tsc --noEmit` exit 0 |
| `make imports` | `Contracts: 8 kept, 0 broken.` |
| `make test-unit` | `2212 passed in 12.61s` |
| `make test-api ARGS='-k "trip or profile or budget"'` | `140 passed, 592 deselected in 28.71s` |
| `make test-api` (all, extra) | `732 passed in 316.04s (0:05:16)` |
| `make test-authz` (extra) | `95 passed, 14 skipped in 30.76s` |
| `make test-contract` (extra) | `126 passed, 2 deselected in 19.42s` |
| `cd apps/demo-web && npm run lint` | exit 0, no findings |
| `npx tsc --noEmit` | exit 0, no output |
| `npm test` | `Test Files  22 passed (22)` · `Tests  377 passed (377)` |
| `npm run build` | `✓ Compiled successfully` |
| `make demo-web-check` | exit 0 · `Tests  377 passed (377)` · `✓ Generating static pages using 7 workers (21/21)` |
| `make openapi-check` | `openapi-check: contracts/, apps/web/lib/api/schema.d.ts and apps/web/lib/api/any-city-schema.d.ts are up to date` |

Not run: `make check` and the full E2E suites (`make e2e`, demo-web Playwright). Fast mode was chosen for tonight's deadline, so CI covers them. The changed E2E password helpers are therefore not verified locally.

## Acceptance

| Criterion | Status | How |
| --- | --- | --- |
| Email rules and typo suggestion (`a..b@gmail.com`, `.a@x.com`, `a.@x.com`, `a@x`, `a@x.c`, 5- and 31-character Gmail local parts, `abc@gmail.con`) | verified | `validation.test.ts`, `auth-validation.test.tsx` |
| Password rules (`abcdefgh`, `Abcdefg1`, `ABCDEFG1!`, `Abcdef!1`, 72 and 73 characters, local part, leading space) and the live checklist | verified | `validation.test.ts`, `auth-validation.test.tsx`, `profile-validation.test.tsx` |
| Supabase's weak-password message is shown | verified | `auth-validation.test.tsx`, `profile-validation.test.tsx` |
| Resend calls `auth.resend` and is disabled for 60 s after each send; "Email not confirmed" and send-failure mapping; no account disclosure | verified | `auth-validation.test.tsx` |
| Past start date on create and patch is 422; a patch without a date change on an old trip is allowed | verified | `test_trips.py` (4 new tests), `test_trip_validation.py`, `test_trip_today.py` |
| Budget 10,000,000.00 accepted, 10,000,000.01 rejected; settings limit 1,000,000.00 | verified | `test_trips.py`, `test_costs.py`, `test_settings_limits.py`, `pages.test.tsx` |
| `ZZ` country, inactive currency, display names `12345` and `<b>x</b>` rejected (API and browser) | verified | `test_me.py`, `test_profile_rules.py`, `profile-validation.test.tsx` |
| No API shape change; contract unchanged | verified | `make openapi-check` |
| Production dashboard settings match the browser rules | not verified | Done by the operator in the dashboard before this run; recorded in `deployment.md` section 12; no live sign-up was run here |

## Blockers, proposed decisions, open issues

- Blockers: none.
- Proposed decisions: none beyond IMD-234, which this pull request records.
- Open issues:
  - `make check` and the E2E suites are left to CI.
  - The reference `apps/web` sign-up form keeps its own, looser password rule. With the new local and production Supabase settings, a weak password there now gets Supabase's rejection message. The deployed frontend is demo-web (IMD-225).
  - Accounts and profiles saved before this change are not re-validated. The rules apply to new input only.
