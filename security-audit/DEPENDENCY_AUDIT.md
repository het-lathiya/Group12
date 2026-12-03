# Dependency audit

Audit date: 3 December 2026. Every scan below ran in this audit on `main` at `bda83b7` unless stated. No dependency was added, removed or upgraded.

## Results

| Scope | Tool and command | Result |
| --- | --- | --- |
| API (Python), locked set from `apps/api/uv.lock` | `pip-audit` on the exported requirements | `No known vulnerabilities found` |
| Deployed web app `apps/demo-web` | `npm audit` | `found 0 vulnerabilities` |
| Reference web app `apps/web`, runtime only | `npm audit --omit=dev` | `found 0 vulnerabilities` |
| Reference web app `apps/web`, all | `npm audit` | `14 moderate severity vulnerabilities` (0 high, 0 critical) |
| Secrets in history | gitleaks in the CI `guards` job | 653 commits scanned, no leaks |
| Python static analysis | Bandit on `apps/api/app` (20 605 lines) | 4 Low, all reviewed (see SEC-14) |
| Multi-language static analysis | Semgrep `p/default` (202 files) | 1 result, false positive (SEC-14) |

## The 14 moderate advisories in `apps/web`

All sit in development tooling that never ships in the production image (`output: "standalone"` copies only runtime modules):

`@stryker-mutator/core`, `@stryker-mutator/vitest-runner`, `@ts-morph/common`, `ts-morph`, `@typescript-eslint/*` (6 packages), `typescript-eslint`, `minimatch`, `qs`, `shadcn`, `typed-rest-client`.

They come from transitive `minimatch` and `qs` versions. `npm audit fix` without `--force` would change the lock file; that is a dependency change, which the audit rules say needs the owner's approval, so it was not run. **Recommendation:** a separate pull request runs `npm audit fix` in `apps/web`, then the unit, lint and mutation commands, and records the reason (the project rules §2).

## Supply-chain controls

| Control | State |
| --- | --- |
| Lock files committed (`uv.lock`, `package-lock.json` ×2) | Yes |
| CI installs from lock files (`uv sync --locked`, `npm ci`) | Yes |
| `pip-audit` and `npm audit` in CI | Yes: `pip-audit` fails on any known vulnerability (`ci.yml:179-185`); `npm audit` fails only on critical ones (`ci.yml:193`), so moderate and high advisories pass CI unnoticed |
| Automated update pull requests | No `.github/dependabot.yml` (see matrix §7) |
| GitHub Actions pinned to SHAs | No (SEC-12) |
| Container base images pinned by digest | No: `python:3.12-slim`, `node:22-slim` by tag; image scanning not set up | 

**Recommendation:** add Dependabot for `pip`, `npm` and `github-actions`; pin action SHAs and base-image digests; turn on ECR scan-on-push (AWS account owner).
