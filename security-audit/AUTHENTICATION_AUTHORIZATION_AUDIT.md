# Authentication and authorization audit

Audit date: 3 December 2026. Method: code review of `apps/api/app/auth/`, `app/main.py`, the repositories and migrations; the authz test suite; signed-out probes against production. No real account was used.

## Authentication

| Check | Evidence | Result |
| --- | --- | --- |
| Tokens are verified, not just decoded | `app/auth/tokens.py:103-115` calls `jwt.decode` with the key, algorithms, `audience`, `issuer` and a 30 s leeway | Pass |
| Algorithm confusion and `alg: none` refused | JWKS path accepts only `ES256`, `RS256`, `EdDSA` (`tokens.py:30`); HS256 only when no JWKS URL is set (`tokens.py:119-125`). Production probe with `alg: none` → 401 | Pass |
| Expired and wrong-issuer tokens refused | `exp`, `iss`, `aud` required by `jwt.decode`; unit tests in `tests/unit/auth/` | Pass (CI) |
| One answer for every failure (no oracle) | `_reject` (`tokens.py:57`) returns the same 401 `UNAUTHENTICATED`; only the reason class is logged at info level, never the token or a claim value (`tokens.py:58-59`) | Pass |
| JWKS outage does not open access | Key fetch failure raises `ServiceUnavailable` (503), not success (`tokens.py:88-98`) | Pass |
| Tokens never logged | Redaction filter in `app/core/logging.py`; access log stores a 12-character user hash | Pass |
| Password policy, lockout, brute-force protection, email verification, reset flow | Handled by Supabase Auth, not this code | **Not verified**: needs the Supabase dashboard (project owner) |
| Session storage in the browser | Supabase session in `localStorage` (`storageKey: "tripbook-demo-auth"`); readable by any script on the page, so XSS would expose it. The new CSP (`object-src 'none'`, `base-uri 'self'`, no third-party scripts) lowers that risk; `'unsafe-inline'` remains | Medium, accepted design (SEC-06) |
| MFA | Not offered | Informational; not required by the specification |
| Sign-out | The app calls Supabase `signOut`, which clears the stored session; the API is stateless, so a stolen token stays valid until it expires (Supabase default 1 hour) | Informational |

## Authorization

| Check | Evidence | Result |
| --- | --- | --- |
| Every `/api/v1` route requires a user | `app/main.py:101` puts `Depends(current_user)` on the whole `/api/v1` router; `tests/authz/test_route_inventory.py` fails if a route escapes it; production: 38 of 38 operations → 401 | Pass |
| User id comes only from the token | `CurrentUser` dependency (`app/auth/deps.py:65`); request schemas have no owner field | Pass |
| Other users' resources → 404, never 403 or data | `tests/authz/test_ownership.py` (TC-063, TC-064: user B against every owned route in `route_matrix.py`; TC-346: a version cannot be restored through another trip; TC-348: a body `user_id` is refused on every owned route) | Pass (CI, `91 passed`) |
| Row-level security as a second layer | `migrations/sql/0005_mvp_security.sql` policies on owned tables; grants revoked from `anon` and `authenticated` on reference tables; `tests/authz/test_rls.py` | Pass (CI) |
| Any-city routes owned correctly | `tests/authz/test_any_city_routes.py` | Pass (CI) |
| Admin or privileged roles | None exist; no role claim is trusted | Pass |
| IDOR with sequential ids | All ids are random UUIDs | Pass |

## Not covered

- A manual penetration test of the sign-in, reset and Google OAuth flows with team test accounts.
- Supabase project settings (rate limits on sign-in, password length, leaked-password check, redirect allow-list for OAuth). The project owner should export and review them.
