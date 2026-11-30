# IMD-225 · switchable web deployment

- Run: RUN-120A · Part 1 · Owner: chaudhari kirtan sandipbhai (Kirtan) · Points: 0
- Status: implemented; PR review and CI pending
- Base commit: `465607018f4c7ccb60ec67353f3ece73c7322f0b`
- Traces: IMD-225, IMP-218, FR-123, NFR-005, NFR-015, NFR-035

## Changes

- Both deploy workflows resolve optional `<ENV>_WEB_APP_DIR` to `apps/web` when unset or empty.
  The selected directory supplies the build context and Dockerfile. Only `apps/demo-web` gets
  `API_ORIGIN` from the existing API URL and `NEXT_PUBLIC_API_BASE_URL=/api/v1`.
- `apps/demo-web/Dockerfile` uses the existing `node:22-slim` base, `npm ci`, `next build`,
  non-root `node`, port 3000 and `next start`. Public values and the API origin are available
  during build and in the image environment. Full dependencies support `next.config.ts` at startup.
  The companion `.dockerignore` matches the existing web exclusions, including environment files.
  No RUN-119 application source is included in this part.
- `scripts/predeploy_check.sh` prints the selected directory and checks the demo directory and
  Dockerfile against the deployed Git ref, rather than local working files.
- `docs/guides/deployment.md` documents the staging-to-production switch, web-only rebuild/update,
  smoke gate and rollback by unsetting the variable.
- Service templates are unchanged. Port 3000, health path `/` and all existing environment values
  retain their original renderings.

## Commands and evidence

Disposable verification scripts and render artifacts were written outside the repository under
`/tmp/group12-r120a.I68z5S/`; no AWS operation or repository variable update was performed.

| Command | Result |
| --- | --- |
| `actionlint .github/workflows/deploy-staging.yml .github/workflows/deploy-production.yml` | Exit 0, no output |
| `shellcheck scripts/predeploy_check.sh` | Exit 0, no output |
| `python3 /tmp/group12-r120a.I68z5S/verify_switch.py` | 16 executed web-build cases pass: unset/empty/explicit reference selection matches `origin/main`; demo context, Dockerfile, API origin and API base pass, with and without a trailing slash on the API URL |
| `envsubst` + `jq -e .`, invoked by the script above | `PASS templates: 12 envsubst + jq renders equal origin/main with switch unset, empty and set; web port 3000, health / unchanged` |
| `git fetch origin feat/demo-web-frontend` | RUN-119 ref `a31e53a347fa2acab35b6ab01f32562243006afc` fetched |
| `docker ps` | No running containers before the image test |
| `docker build --platform linux/amd64 -f <temporary-source>/Dockerfile ... <temporary-source>` | `PASS docker build: RUN-119 a31e53a source copied outside the repo; final image created` |
| `python3 /tmp/group12-r120a.I68z5S/smoke_image.py` | `PASS image startup: / 200; /sign-in/ 200; /api/v1/probe proxied; uid 1000; image port 3000; API_ORIGIN retained` |
| `git diff --check` | Exit 0, no output |

The image uses an archived copy of RUN-119 in a temporary directory with this part's Dockerfile
and ignore file, and public fixture build values. The proxy smoke uses a local fixture server
inside the test container. The test container was removed afterwards. Full repository checks
are delegated to PR CI; this part changes no journey or application source.

## Acceptance and rollout follow-up

- Verified: workflow defaults preserve the original web build arguments (the explicit Dockerfile
  resolves to the same file previously selected implicitly); all other workflow settings and
  operations equal the base revision. API and web templates render identically in both environments.
- Verified: switched build arguments, local server-mode image build, sign-in HTTP 200, proxy
  forwarding, non-root runtime and existing container port/health configuration.
- Rollout dependency: the existing API exposes readiness at `/health/ready`. RUN-119's generic
  rewrite forwards `/api/v1/health/ready` unchanged, which is 404 against that route layout in the
  fixture smoke. RUN-119/RUN-120B must supply its readiness mapping and pass the requested smoke
  and axe checks before either environment's switch is enabled.
- Hosted deployment and real-provider smoke: not run. The live staging window remains unchanged.
- Proposed decisions: none; the operator supplied IMD-225 for Part 2.
