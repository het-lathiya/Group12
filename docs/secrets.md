# Secrets register

Which secret values exist, who owns each, where it is stored and when it is rotated. **This file never holds a value**, not even a local one. Variable names come from `.env.example` (specification §4.5); a new secret variable gets a row here in the same pull request that adds it. The hosted accounts (GitHub, AWS, Supabase, Google AI Studio, OpenRouteService, email sender) and their owners are recorded in [docs/decisions/accounts.md](decisions/accounts.md) (IMP-113). The "Owner member" column confirms who holds each value; it names a member, never a value.

## Where values live

| Environment | Store |
| --- | --- |
| Local (each member) | Untracked `apps/api/.env` and `apps/web/.env.local`, copied from `.env.example` and `apps/web/.env.local.example`; local Supabase keys come from `supabase status -o env` |
| Pull-request CI | No secret except the built-in `GITHUB_TOKEN`; `AI_PROVIDER=MOCK` and fixed local values in `.github/workflows/ci.yml` |
| Staging and production | AWS SSM Parameter Store SecureString parameters `/group12/<env>/<NAME>`, which reach the API container as ECS `secrets` references (IMD-102, [docs/guides/aws-setup.md](guides/aws-setup.md)). Non-secret settings live in `infra/aws/services/*.json.tmpl`. The web image holds only `NEXT_PUBLIC_*` values. GitHub Actions authenticates through the OIDC role `group12-github-deploy`, so no AWS key is stored anywhere |
| Team copy | The team password manager, one entry per hosted value, shared only with the owner and the integration lead |
| AWS set-up names | Untracked `infra/aws/env.sh`, which holds names and no secret |

## Register

"Local stack" values are created by `supabase start` on each member's machine, only work against that machine's stack and never leave it.

| Variable | Secret? | Owner role | Owner member | Where stored | Rotation rule |
| --- | --- | --- | --- | --- | --- |
| `DATABASE_URL` | Yes in staging and production (holds the database password); local default is not secret | Database Engineer (Malhar), with the DevOps Engineer and Integration Lead (Kirtan) for the hosted values | TO BE FILLED BY KIRTAN | Local: `apps/api/.env`. Staging, production: SSM `/group12/<env>/DATABASE_URL`, password manager | Change the RDS master password, then run `infra/aws/04_ssm.sh --overwrite` and redeploy, when exposed or when a member with access leaves |
| `TEST_DATABASE_URL` | No (fixed local and CI value `travel_test`) | Database Engineer (Malhar) | TO BE FILLED BY KIRTAN | `.env.example` default, `ci.yml` | None; never point it at a hosted database |
| `SUPABASE_URL` | No: A1 §4.3 makes it plain environment, and the same URL is public in the web app | Backend Engineer, Auth (Het), with the Integration Lead for hosted values | TO BE FILLED BY KIRTAN | Local: `apps/api/.env` (local stack). Staging, production: service template, from the repository variable `<ENV>_SUPABASE_URL` | None while the project exists; it changes only when the project is replaced, and then every store is updated |
| `SUPABASE_JWT_SECRET` | Yes | Backend Engineer, Auth (Het), with the Integration Lead for hosted values | TO BE FILLED BY KIRTAN | Local: `apps/api/.env` (local stack). Not used in staging or production: the hosted project uses JWT Signing Keys (JWKS mode), its legacy secret is being revoked, and the SSM parameter must not be created | Local: `make stack-down` and a fresh stack |
| `SUPABASE_JWKS_URL` | No (public URL) | Backend Engineer, Auth (Het) | TO BE FILLED BY KIRTAN | Service template in `infra/aws/services/`: `<ENV>_SUPABASE_URL` plus `/auth/v1/.well-known/jwks.json`, filled by the deploy workflow, or by `env.sh` in the set-up | None; the signing keys rotate in the Supabase dashboard and the API reads them from this URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (bypasses row-level security) | Frontend and QA Engineer, E2E (Krrish) | TO BE FILLED BY KIRTAN | Local only: `apps/api/.env` for `make e2e` | Never set outside the local stack; if a hosted service-role key is ever exposed, rotate it in the Supabase dashboard at once |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No (public by design; row-level security protects data) | Frontend Engineer, Web App Lead (Manasvi), with the Integration Lead for hosted values | TO BE FILLED BY KIRTAN | Local: `apps/web/.env.local`. Staging, production: repository variable `<ENV>_SUPABASE_ANON_KEY`, a build argument of the web image | Rotate in the Supabase dashboard, then rebuild the web image |
| `GEMINI_API_KEY` | Yes (billed; spending control in production) | AI Engineer, Provider Layer (Nidhi) | TO BE FILLED BY KIRTAN | Staging, production: SSM `/group12/<env>/GEMINI_API_KEY`, password manager. Local: only for `make live-smoke`, a personal key in `apps/api/.env`. May hold several comma-separated keys (key rotation, RUN-143): each generation takes the next key and switches to another after a rate-limit, quota or invalid-key error | Revoke and replace at once when exposed; replace when a member with access leaves; never in pull-request CI |
| `GEMINI_FALLBACK_MODEL_ID` | No (a model identifier) | AI Engineer, Provider Layer (Nidhi) | No value recorded here | Staging, production: repository variable `<ENV>_GEMINI_FALLBACK_MODEL_ID`, rendered into the API service template's plain environment by the deploy workflow (set-up: `infra/aws/env.sh`). Unset or empty turns the fallback off (IMD-222) | Change the variable and redeploy; no rotation |
| `GROQ_API_KEY` | Yes | AI Engineer, Provider Layer (Nidhi), with Integration Lead (Kirtan) for SSM | One team key; account provisioning not verified | Local: untracked `apps/api/.env`. Staging, production: password manager and SSM `/group12/<env>/GROQ_API_KEY`, injected only as ECS `secrets` when the Groq model is enabled (IMD-223). Never PR CI | Revoke and replace after exposure or access changes. May hold several comma-separated keys, rotated like `GEMINI_API_KEY` (key rotation agreed by the team, RUN-143) |
| `GROQ_MODEL_ID` | No (a model identifier) | AI Engineer, Provider Layer (Nidhi) | Choice: `openai/gpt-oss-20b` | Repository variables `STAGING_GROQ_MODEL_ID`, `PRODUCTION_GROQ_MODEL_ID` render plain API environment. Empty, or no key, disables the second provider (IMD-223) | Change the variable and redeploy; no rotation |
| `GEOAPIFY_API_KEY` | Yes | Backend Engineer, Places (Manal) | Free plan (3,000 credits a day, no card) | Local: optional, untracked `apps/api/.env`. Staging, production: SSM `/group12/<env>/GEOAPIFY_API_KEY`, password manager, for whoever runs `python -m app.places.photos`. Empty turns the place-link lookup off | Revoke and replace when exposed or when a member with access leaves |
| `ORS_API_KEY` | Yes | Backend and QA Engineer, Routing (Junaid) | TO BE FILLED BY KIRTAN | Staging, production: SSM `/group12/<env>/ORS_API_KEY`, password manager. Local: optional, `apps/api/.env` | Revoke and replace when exposed or when a member with access leaves |
| RDS master password (not an environment variable) | Yes | DevOps Engineer and Integration Lead (Kirtan) | TO BE FILLED BY KIRTAN | Inside `DATABASE_URL` in SSM, password manager. Set by the owner, not managed by RDS | Change it on the instance and update `DATABASE_URL` when exposed or when a member with access leaves |
| `E2E_STAGING_EMAIL`, `E2E_STAGING_PASSWORD` | Yes (sign in to the pre-created staging test account) | Frontend and QA Engineer, E2E (Krrish), with the Integration Lead (Kirtan), who creates the account and the two GitHub Actions secrets | TO BE FILLED BY KIRTAN | GitHub Actions secrets, read only by the manual `staging` job of `.github/workflows/e2e.yml` (IMP-414); password manager. Never in a file, a log or a Playwright report | Change the account password and both secrets when exposed or when a member with access leaves |
| `FINETUNED_API_KEY` | Yes when used | AI Engineer, Provider Layer (Nidhi) | TO BE FILLED BY KIRTAN | Empty in Stage 1 | Defined by the Stage 2 decision that enables the adapter |

`GEMINI_MODEL_ID` is not secret: Nidhi records the chosen identifier in [docs/decisions/accounts.md](decisions/accounts.md) section 3, and it is set in `infra/aws/services/api.staging.json.tmpl` by the pull request that switches staging to Gemini (IMP-316).

Non-secret settings (`APP_ENV`, `ALLOWED_ORIGINS`, caps, timeouts, `WIKI_USER_AGENT`, `FEATURES_DISABLED` and the other `NEXT_PUBLIC_*` names) are listed only in `.env.example`.

## Repository variables (AWS deploys)

These are GitHub Actions **variables, not secrets**: none of them is a secret, so they may be read in logs (A1 §4.4). Owner for all of them: DevOps Engineer and Integration Lead (Kirtan). Where each value comes from is in [docs/guides/aws-setup.md](guides/aws-setup.md) section 12. The AWS account holds no access key for CI.

| Variable | Meaning |
| --- | --- |
| `AWS_REGION`, `AWS_ACCOUNT_ID` | Region (`ap-south-1`) and account |
| `AWS_DEPLOY_ROLE_ARN` | The OIDC role `group12-github-deploy` |
| `ECR_API_REPO`, `ECR_WEB_REPO` | The two ECR repositories |
| `ECS_EXECUTION_ROLE_ARN`, `ECS_INFRASTRUCTURE_ROLE_ARN` | The two ECS roles |
| `AWS_SUBNET_IDS`, `API_TASKS_SECURITY_GROUP` | Network of the release task, recorded from the API service |
| `STAGING_API_SERVICE_ARN`, `STAGING_WEB_SERVICE_ARN` | The staging services |
| `STAGING_API_URL`, `STAGING_WEB_ORIGIN` | The staging URLs |
| `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY` | Public values of the auth-only Supabase project |
| `STAGING_FEATURES_DISABLED` | Switched-off features; unset means `!any_city_mode` (any-city ON, IMD-220) |
| `STAGING_GEMINI_FALLBACK_MODEL_ID` | Gemini fallback model ID (IMD-222); may be unset or empty (fallback off) |
| `STAGING_GROQ_MODEL_ID`, `PRODUCTION_GROQ_MODEL_ID` | Optional Groq model ID (IMD-223); empty disables Groq. Kirtan creates the environment's SSM key before enabling its model |
| `STAGING_WIKI_USER_AGENT`, `PRODUCTION_WIKI_USER_AGENT` | `WIKI_USER_AGENT` of the API (app name + team contact, A2 §7.2); required when any-city mode is ON, may be empty when OFF |
| The `PRODUCTION_*` equivalents | Set in IMP-801; checked by `scripts/predeploy_check.sh production <tag>` |

`OVERPASS_RETRY_BUDGET_S`, `OVERPASS_FALLBACK_URLS` and `OVERPASS_FALLBACK_TIMEOUT_S` (IMD-226) are not secrets and not repository variables: the service templates do not set them, so the defaults in `.env.example` apply.

## Rules for every secret

- Never commit, print, log or paste a value: not in code, tests, fixtures, issues, pull requests, progress records or chat. Redact keys in any pasted command output.
- CI fails when a real env file is tracked (the `guards` job; only the two templates are allowed) and when gitleaks finds a secret pattern.
- Do not set `GOOGLE_API_KEY`: the Gemini SDK would prefer it to `GEMINI_API_KEY`.
- **When a value is exposed**: tell the owner and the integration lead at once, rotate it first, then remove it from where it leaked. Removing a commit does not un-expose a value that was pushed.
