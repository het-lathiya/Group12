# Remediation log

Branch `fix/security-headers-audit`, based on `main` at `bda83b7`. Fixes were made in priority order (High first). Each was retested before the next. **None is deployed.**

| Order | Finding | Severity | Change | Commit | Retest | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | SEC-01 (API part) | High | New `apps/api/app/core/security_headers.py`: pure ASGI middleware adds HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, a deny-all CSP (not on the dev-only `/docs` and `/redoc`), and `Cache-Control: no-store` on `/api/v1`. Registered in `app/main.py` between CORS and the request id middleware, so 401s, CORS preflights and 404s get the headers too | `4c5a561` | `pytest tests/authz/test_security_headers.py`; `ruff check` | `9 passed`; ruff clean. mypy not run locally (blocked by the machine's application control policy); runs in PR CI |
| 2 | SEC-03 | Low | `apps/api/Dockerfile`: uvicorn `--no-server-header` | `5ec8378` | Needs a built image; verify after deploy | Not verified before deploy |
| 3 | SEC-01 (deployed web), SEC-02 | High, Low | New `apps/demo-web/lib/security-headers.ts`; `next.config.ts` applies it to `/:path*` and sets `poweredByHeader: false`. CSP lists only what the app loads: own scripts (`'unsafe-inline'` for Next.js bootstrap; `'unsafe-eval'` only in `next dev`), Supabase origin, OpenFreeMap tiles, Google Fonts, `https:` images | `542e55e` | Unit tests; local production build (`next build` + `next start`) inspected with `curl -I` and the browser console; E2E | 5 unit tests passed; headers present, no `X-Powered-By`; landing, sign-in, tiles and icon font loaded with no CSP violation; E2E demo-web `9 passed` |
| 4 | SEC-01 (reference web), SEC-02 | High, Low | Same for `apps/web` (rollback app), with the API origin added to `connect-src` because this app calls the API directly | `6c2782a` | Unit tests, `tsc`, ESLint, Prettier; E2E | 4 unit tests passed; type and lint clean; E2E journey 4, map 8, itinerary-edit 8, auth/keyboard 12, floor 1, failures 1+1 passed |

E2E evidence: [run 47062092186](https://github.com/het-lathiya/Group12/actions/runs/47062092186) on `6c2782a`, conclusion `success`.

## Not fixed, and why

| Finding | Severity | Reason not fixed here | Owner of the next step |
| --- | --- | --- | --- |
| SEC-05 body size limit | Medium | Needs a new error code (413) in the §6.3 envelope, which changes the API contract and the specification registers; the project rules §10 requires a team decision first | Team (proposed decision), then API owner |
| SEC-06 token in `localStorage`, CSP `'unsafe-inline'` | Medium | Design change (nonces make every page dynamic; cookie sessions change the auth flow) | Team |
| SEC-15 API uses the DB master user | Medium | Needs a new database role, an SSM value and an infrastructure change; AWS scripts are run only by the account owner | AWS account owner |
| SEC-07 422 before 401 | Low | Changes the response order of every route for a small gain | Team |
| SEC-08 `/health/ready` detail | Low | Response shape is a contract | Team |
| SEC-09 HTTP redirect | Low | Load balancer setting | AWS account owner |
| SEC-10 per-task rate limit | Low | Accepted while 1 task runs | Team, if scaling out |
| SEC-12 action SHAs, CI-1 to CI-3 | Low | Workflow changes are better reviewed on their own | Team |
| SEC-13 dev advisories | Low | Changing the lock file is a dependency change needing approval | Team |
| SEC-16 backups and encryption | Low | Needs AWS access | AWS account owner |
| TP-1, TP-2, A11Y-1, PERF-1 to PERF-4 | Low / not verified | Hardening and measurement work | Team |

## Deploy and verify (needs the project owner's approval)

1. Review and merge the pull request (Rebase and merge).
2. Tag a release on `main` and run `deploy-production.yml` (production environment approval).
3. Run the two `curl -sI` checks in [CICD_DEPLOYMENT_AUDIT.md](CICD_DEPLOYMENT_AUDIT.md) and sign in with a team test account to check for CSP violations on the dashboard, a trip, the map and generation.
4. Record the result here and change SEC-01, SEC-02 and SEC-03 to "fixed and verified in production".
