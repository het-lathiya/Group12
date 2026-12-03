# CI/CD and deployment audit

Audit date: 3 December 2026. Method: review of `.github/workflows/` (`ci.yml`, `e2e.yml`, `course-reports.yml`, `deploy-staging.yml`, `deploy-production.yml`), the repository's hooks, and the CI runs of this branch.

## Pipeline security

| Check | Evidence | Result |
| --- | --- | --- |
| No `pull_request_target` (which would run fork code with secrets) | Search of all workflows: none | Pass |
| No untrusted `${{ }}` expressions inside `run:` scripts | Inputs such as the release tag pass through `env:` (`deploy-production.yml`, "Check the release tag" step) | Pass |
| Least-privilege `permissions:` | `contents: read` at workflow level; `id-token: write` only in the deploy jobs | Pass |
| Cloud credentials | OIDC role through `aws-actions/configure-aws-credentials`; no stored AWS keys | Pass |
| Production deploy gated | `workflow_dispatch` with a release tag; the tag must match `vMAJOR.MINOR.PATCH` and be on `main`; `environment: production` with a required reviewer; `concurrency` group without cancel | Pass |
| Migrations | Run by a release task before the service update; the container never migrates on start (IMD-38); forward only | Pass |
| Rollback | Deploy the previous tag | Pass (documented; not exercised in this audit) |
| Secret scanning | gitleaks pinned release with checksum, `--redact` (`ci.yml:113-142`) | Pass |
| Dependency audit | `pip-audit` fails on any vulnerability; `npm audit` fails on critical only (`ci.yml:179-193`) | Pass with note: raise the npm threshold to `high` |
| Third-party actions pinned to SHAs | Tags only (`actions/*@v7`, `aws-actions/configure-aws-credentials@v6`, `supabase/setup-cli@v3`) | **Fail: SEC-12 (Low)** |
| Live provider keys in PR CI | Tests use MOCK; live checks only through `make live-smoke` with an explicit key | Pass |
| Commit attribution and identity | `.githooks/commit-msg` and the CI `attribution` job | Pass |
| Branch protection | Rebase and merge only; one approval (the project rules §12) | Pass (repository settings not read by the audit; stated by the team) |

## This branch in CI

| Run | Result |
| --- | --- |
| E2E [47062092186](https://github.com/het-lathiya/Group12/actions/runs/47062092186) on `6c2782a` (all four code fixes, new CSP on both web apps) | `success`. demo-web smoke and any-city with axe `9 passed`; reference app: journey `4 passed`, map `8 passed`, itinerary-edit `8 passed`, auth to keyboard `12 passed`, floor `1 passed`, provider failure `1 passed` and `1 passed`; live any-city `4 passed`; staging skipped |
| CI (`ci.yml`) on the pull request | See the pull request checks; unit, API, authz and type jobs run only on pull requests |

## Deployment status of the fixes

**Not deployed.** Production still runs `46b0757` without the headers. Deploying needs: merge to `main` (one approval, Rebase and merge), a release tag on `main`, then `deploy-production.yml` approved by the production environment reviewer. After deploy, verify with:

```bash
curl -sI https://<web origin>/ | grep -iE 'content-security|strict-transport|x-frame|x-content-type|referrer|permissions|x-powered-by'
curl -sI https://<api origin>/health | grep -iE 'strict-transport|x-frame|content-security|server'
```

Expected: all security headers present, no `x-powered-by`, no `server: uvicorn`. Then sign in with a team test account and load the dashboard, a trip, the map and generation, watching the browser console for CSP violations.

## Findings

| ID | Finding | Severity | Status |
| --- | --- | --- | --- |
| SEC-12 | Actions pinned by tag | Low | Open |
| CI-1 | `npm audit` gate only fails on critical | Low | Open: raise the level in `scripts/npm_audit.sh` from critical to high |
| CI-2 | No container image scan in CI | Low | Open: add a Trivy step on the built images, or ECR scanning |
| CI-3 | No Dependabot configuration | Low | Open |
