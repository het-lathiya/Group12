# Deployment: staging and production

- **Cards:** IMP-112 (image, smoke tests), IMP-217 (AWS foundation), IMP-218 (web image, AWS deploy workflows, release task) (US-002; FR-123; NFR-005, NFR-015, NFR-035)
- **Owner:** Kirtan (DevOps Engineer and Integration Lead)
- **Status:**
  - The local container path works.
  - Hosting is AWS (IMD-99). Vercel and Render are not used. The set-up is in [aws-setup.md](aws-setup.md); it is run by Kirtan, and its results are not recorded yet.
  - The deploy workflows follow A1 §4.5 and end green while their repository variables are missing. The first real deploy and the forced-failure run are recorded at IMP-299.

| Part | Where it runs | How it is deployed |
| --- | --- | --- |
| Web app (`apps/web/Dockerfile`) | Amazon ECS Express Mode service `group12-web-<env>` | Image pushed to ECR by the deploy workflow |
| API (`apps/api/Dockerfile`) | Amazon ECS Express Mode service `group12-api-<env>` | Image pushed to ECR by the deploy workflow |
| Database | Amazon RDS PostgreSQL 16, private, `travel_<env>` | Migrations from the release task (A1 §4.5, IMP-218), never on container start (IMD-38) |
| Auth | Hosted Supabase project, sign-in only (IMD-101) | Settings in the Supabase dashboard |

## 1. The images

`apps/api/Dockerfile` builds the production API image, with the repository root as build context:

- **Base and install:** `python:3.12-slim` with a normal (non-editable) wheel install of `apps/api`, so the prompt templates ship as package data (IMP-111).
- **Contents:** no dev extras or tests. For the release task it holds the migrations, `scripts/release.sh`, `data/places/` and `data/guides/` (when present); `data/fixtures/` stays out.
- **User:** a non-root user (`app`, uid 10001).
- **Command:** `uvicorn app.main:app` on `${PORT:-8000}`. The service template sets `PORT`.
- **Version:** `/health` reports `BUILD_VERSION`, the build argument baked into the image (the commit SHA, IMD-103), or `dev` locally.
- **No migrations on start:** the container never runs migrations (IMD-38).
- **Bad configuration:** the API refuses to start on a bad configuration and names the variable, never its value (FR-124).

`apps/web/Dockerfile` builds the production web image, with `apps/web` as build context. It is a standalone Next.js build on `node:22-slim`, run as the non-root user `node` on `PORT` 3000 with `HOSTNAME=0.0.0.0`. The four `NEXT_PUBLIC_*` values are build arguments, because Next.js inlines them, so each environment gets its own image. Neither image holds a secret or an `.env` file (TC-355, TC-434).

### Local container smoke (A1 §4.6, TC-338)

From the repository root. `docker compose up` needs no env file: the `api` service runs with `AI_PROVIDER=MOCK` against the compose `db`, and the web build arguments default to public local values.

```sh
make db-up
docker compose run --build --rm --no-deps api sh scripts/release.sh   # the release task: stub and migrations
docker compose up --build -d api web                                  # API on 8000, web on 3000
make smoke URL=http://localhost:8000 ARGS='--web-origin http://localhost:3000'
docker compose down
```

## 2. Deploy configuration

Deploys on AWS use the repository variables of A1 §4.4 and an OIDC role, so no AWS key and no deploy secret is stored. The names are in [docs/secrets.md](../secrets.md); the values are set in [aws-setup.md](aws-setup.md) section 12. The service secrets live in SSM Parameter Store.

## 3. API service

Replaced by the AWS set-up: see [aws-setup.md](aws-setup.md) sections 7 and 8. Render is not used (IMD-99).

## 4. Web service

Replaced by the AWS set-up: see [aws-setup.md](aws-setup.md) sections 9 and 10. Vercel is not used (IMD-99), so there are no pull-request previews. The staging API allows only the exact staging web origin (NFR-015).

### Switching to the final frontend (IMD-225)

`STAGING_WEB_APP_DIR` and `PRODUCTION_WEB_APP_DIR` are optional repository variables. Unset or
empty selects `apps/web`, with the existing API base URL, feature flags and service configuration.
Set `<ENV>_WEB_APP_DIR=apps/demo-web` only after RUN-119 and RUN-120A are on the deployed commit
and RUN-120B's any-city screens and smoke/axe checks pass. Switch staging first, then production.

1. Set the repository variable for the target environment, for example:
   `gh variable set STAGING_WEB_APP_DIR --body apps/demo-web` (production: `PRODUCTION_WEB_APP_DIR`).
   Run `scripts/predeploy_check.sh staging <sha>` or `scripts/predeploy_check.sh production <tag>`;
   its `INFO web app dir:` line must name `apps/demo-web`, and the directory and Dockerfile checks
   must pass on that commit. Use a staging-tested release tag on main for production.
2. **Redeploy web only.** With the target workflow's environment and deploy helpers loaded, run
   its **Build and push the web image** and **Update the web service** steps. Set `WEB_APP_DIR`
   from `<ENV>_WEB_APP_DIR`, defaulting to `apps/web`. The build context and Dockerfile come from
   that directory. For `apps/demo-web`, the build passes `NEXT_PUBLIC_API_BASE_URL=/api/v1` and
   `API_ORIGIN=${API_URL%/}`, using the existing `<ENV>_API_URL`; the other public build arguments
   and `BUILD_VERSION` keep their existing values. The image runs `next start` as `node` on port
   3000, with health path `/`. Its API origin is also stored in the image environment, so the web
   service templates need no change. Rebuild for each environment.
3. **Smoke through the web origin.** Set `WEB_ORIGIN` to the target `<ENV>_WEB_ORIGIN` and run:
   ```sh
   curl -fsS --max-time 30 -o /dev/null -w '%{http_code}\n' "$WEB_ORIGIN/sign-in/" # expect 200
   curl -fsS --max-time 30 "$WEB_ORIGIN/api/v1/health/ready"                    # expect ready/degraded JSON
   ```
   Rollout gate: the API currently serves readiness at `/health/ready`. RUN-119's generic
   `/api/:path*` rewrite preserves the `/api/` prefix, so RUN-119/RUN-120B must supply the readiness
   mapping for `/api/v1/health/ready` before this smoke can pass and the switch is enabled.
4. **Rollback:** unset the target variable (`gh variable delete STAGING_WEB_APP_DIR`, or
   `PRODUCTION_WEB_APP_DIR`) and repeat the web-only redeploy from the same commit/tag. This
   rebuilds `apps/web` with its original API base URL and uses the unchanged service template.

## 5. Database and Auth

The database is RDS, set up in [aws-setup.md](aws-setup.md) section 4. It holds the auth stub, applied by `python -m app.db.auth_stub --if-missing` (IMP-219). Supabase serves sign-in only: its URL settings are in section 11 of the same guide, and e-mail confirmation follows IMP-113 section 2, so that the confirmation link reaches `/auth/callback` (IMP-109).

## 6. Deploy workflows

Both follow A1 §4.5. While a repository variable they need is missing, they print `AWS staging not configured (blocked by IMP-217)` or `AWS production not configured (blocked by IMP-801)`, skip the deploy job and end green.

- **`deploy-staging.yml`** runs after the **CI** workflow succeeds on a push to `main`, or by hand from `main`. It never runs on pull requests.
- **`deploy-production.yml`** runs by hand with a release tag `vMAJOR.MINOR.PATCH` (Kirtan). The tag must be on `main`, and the deploy job waits for approval in the GitHub environment `production`. It needs the production templates of IMP-801.

The steps, in order:

1. Assume the deploy role through OIDC.
2. Build the API image and push it, tagged with the commit SHA.
3. Run the release task:
   - register the revision `group12-api-<env>-release`: the service's current task definition with the new image;
   - run it with `sh scripts/release.sh`: auth stub, migrations, seed of `SEED_DIRS`, RAG index;
   - wait, print its CloudWatch log into the job log, and fail on any non-zero exit.
4. Update the API service with the full configuration rendered from its template, wait for the new image, then wait until `/health` reports the commit.
5. Build the web image with the environment's `NEXT_PUBLIC_*` values, push it and update the web service the same way.
6. Load the web page and run `make smoke` with the CORS check.

A failing release task stops the run before any service changes. An embedding outage (index exit 3) only warns (IMD-112).

The release task runs with the service's **current** environment, because its revision is copied from the running service. A new template value such as `SEED_DIRS` therefore reaches the release task on the deploy after the one that sets it.

**Express Mode note.** An Express Mode service leaves `taskDefinition` and `networkConfiguration` empty in `describe-services`. Its task definition is only under `deployments`, on the entry with status `PRIMARY`, and the workflow stops with an error when that entry is missing. The task definition families are `default-group12-<service>-<env>`, for example `default-group12-api-staging`. The release task's network comes from `AWS_SUBNET_IDS` and `API_TASKS_SECURITY_GROUP`.

**Forced failure (TC-438).** Run **Deploy staging** from `main` with `simulate_release_failure` set. The release command becomes `false`, the run fails at the release step, and neither service changes. Record the run link for IMP-299.

**Rollback.** Redeploy the previous tag's images: run `deploy-production.yml` with that tag, or on staging rerun the earlier commit's deploy. Production migrations are forward only: the `down` files exist for tests, so a rollback never reverses a migration, and the older image must work with the newer schema.

**Prompt template (IMD-224).** Staging and production templates set `PROMPT_TEMPLATE_VERSION` to `v5` (live gate evidence in RUN-111b). Rollback: set it back to `v2` in `api.staging.json.tmpl` or `api.production.json.tmpl` and deploy; no data or schema changes.

## 7. First-request time (NFR-005), not measured yet

Express Mode keeps one task running, so there is no sleep (A1 §9.2). After a deploy, Kirtan records the time of the first request with `curl -s -o /dev/null -w '%{time_total}\n' <staging API URL>/health`.

| Measurement | Date (YYYY-MM-DD) | Time since the deploy (minutes) | First `/health` response time (s) |
| --- | --- | --- | --- |
| 1 | | | |
| 2 | | | |
| 3 | | | |

**Wake-up routine before a demo or a test session:** to be written with the measurements.

## 8. Staging windows (IMD-137)

Staging is off between planned staging windows, to keep the AWS bill down. Kirtan turns it on for a window and off again afterwards, and logs every start and stop in the table below.

- Merges to `main` are allowed at any time. The automatic **Deploy staging** run that fails while staging is off is expected.
- Staging must be on, with a green **Deploy staging** run of the latest `main`, before any staging check, the IMP-414 staging run and each gate.
- A stopped RDS instance starts again by itself after 7 days. Stop it again when that happens and log it.
- The load balancer is billed while the services exist, even with no task running.

**Start order**

1. Start the RDS instance `group12-rds`: to be confirmed by Kirtan in the next staging window (the command, and how long it takes).
2. Wait until it reports `available`:
   `aws rds describe-db-instances --db-instance-identifier group12-rds --query 'DBInstances[0].DBInstanceStatus' --output text`
3. Scale the API service, then the web service, back up: to be confirmed by Kirtan in the next staging window (Express Mode scaling is set through `update-express-gateway-service --scaling-target`; whether `minTaskCount` may be 0 is not confirmed).
4. Re-run the deploy of the latest `main`:
   `gh workflow run deploy-staging.yml --ref main -f simulate_release_failure=false`
   and wait for it to end green before any check.

**Stop order** (after the window)

1. Scale the web service, then the API service, down: to be confirmed by Kirtan in the next staging window.
2. Stop the RDS instance `group12-rds`: to be confirmed by Kirtan in the next staging window.
3. Check what is left running (read-only):
   - `aws ecs describe-services --cluster default --services group12-api-staging group12-web-staging --query 'services[].{name:serviceName,running:runningCount,desired:desiredCount}' --output table`
   - `aws rds describe-db-instances --db-instance-identifier group12-rds --query 'DBInstances[0].DBInstanceStatus' --output text`

**Stop and start log**

| Date (YYYY-MM-DD) | Time (IST) | Action (start, stop, auto-restart stopped) | By | Deploy run link (after a start) | Note |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

### 8.1 Course demo window and production through evaluation (IMD-221, IMD-222)

Run by Kirtan. Every command here is **Not verified — run by Kirtan**; record the outcome in the log above and in the window's gate record. No value (model ID, URL, key) is written into the repository except the live URL in step 13.

**Before the window**

1. Nidhi sets the Gemini budget cap on the team Gemini project and records it in [provider-spend-limit.md](../decisions/provider-spend-limit.md) (IMD-222).
2. Nidhi gives Kirtan the fallback model ID (not a secret, but keep it out of the repository).
3. Kirtan sets it for staging and, once IMP-801 has created production, for production. It is a repository variable, not an SSM parameter: an ECS `secrets` entry whose parameter is missing stops the task from starting, and the fallback must stay optional ([docs/secrets.md](../secrets.md)).
   ```sh
   gh variable set STAGING_GEMINI_FALLBACK_MODEL_ID --body '<fallback model ID from Nidhi>'
   gh variable set PRODUCTION_GEMINI_FALLBACK_MODEL_ID --body '<fallback model ID from Nidhi>'
   ```
   Unset or empty turns the fallback off; no deploy step fails because of that. The next deploy sends it to the API service.
4. Confirm the AWS budget and its alerts exist (read-only):
   `aws budgets describe-budgets --account-id "$AWS_ACCOUNT_ID" --query 'Budgets[].{name:BudgetName,limit:BudgetLimit.Amount,unit:BudgetLimit.Unit}' --output table`

**In the window** (after the start order above and a green **Deploy staging** run)

5. `/health` on staging answers `"provider":"GEMINI"`.
6. Generation with the primary model: generate a plan for a new trip, then read the record, `GET /api/v1/generations/<id>`: `outcome` is `model` or `model_repaired`, and `model_id` is the primary model.
7. The fallback model. It triggers only when the primary's retries end in a rate limit or an outage (429, 500, 502, 503, connection failure; PD-RUN-100-1). An invalid primary model ID is a bad request and does **not** trigger it, so do not use that method: it only produces a labelled rule-based plan. There is no safe way to force a 429 or 503 on staging without a code change. So:
   - Check whether any staging generation in the window used it: a record whose `model_id` is the fallback model ID.
   - If none did, record "fallback not exercised on staging; covered by the provider unit tests" in the gate record. Do not change the primary model ID to force it.

### Groq second provider (IMD-223, RUN-108)

Kirtan creates the SSM SecureString **before** enabling `GROQ_MODEL_ID` or deploying with it.
Nidhi supplies the single team key through the password manager; never put it in GitHub variables,
plain ECS environment, a command argument, or a committed file. In Kirtan's terminal, the following
command template reads the value without echoing it and supplies the AWS CLI through stdin:

```bash
set +x
read -r -s -p 'Groq team key: ' groq_secret
printf '\n'
printf '%s' "$groq_secret" | python3 -c '
import json, sys
json.dump({"Name": "/group12/<env>/GROQ_API_KEY", "Type": "SecureString",
           "Value": sys.stdin.read()}, sys.stdout)
' | aws ssm put-parameter --region ap-south-1 --cli-input-json file:///dev/stdin --query Version --output text
unset groq_secret
```

Replace `<env>` with `staging` or `production`; do not run it literally. The existing execution
role can read the `/group12/<env>/` parameter path. The key remains an ECS `secrets` reference.
No AWS command was run against the account for RUN-108.

After the parameter exists, set the non-secret repository variables and deploy normally:

```bash
gh variable set STAGING_GROQ_MODEL_ID --body 'openai/gpt-oss-20b'
gh variable set PRODUCTION_GROQ_MODEL_ID --body 'openai/gpt-oss-20b'
```

The production service template `infra/aws/services/api.production.json.tmpl` (IMP-801) has
plain `GROQ_MODEL_ID=${PRODUCTION_GROQ_MODEL_ID}` and secret
`/group12/production/GROQ_API_KEY`, as in the staging template. For first-time staging setup, `infra/aws/env.sh` has
`STAGING_GROQ_MODEL_ID=`; old copies default to empty. Both workflow renderers and the setup
renderer omit the optional secret reference when the model is empty, so an unset Groq configuration
does not require an SSM parameter. Clear the model variable and redeploy to turn Groq off.

The runtime order is Gemini → Gemini fallback → Groq → labelled rule-based plan. After a genuine
Gemini outage, rate limit, quota exhaustion or timeout, check API-23 for `provider: GROQ` and the
actual `model_id`; the one generation row counts once against both daily caps. If no such event
occurs in the staging window, record "Groq not exercised on staging; covered by recorded provider
and pipeline tests". Do not force an outage or change credentials to exercise the chain. Groq
failures end in a labelled rule-based plan; malformed output shares the one existing repair call.
Embeddings remain Gemini with lexical fallback (IMD-112).
8. End to end on staging, demo cities Jaipur, Udaipur and Mumbai, plus the small town named for G14 ([any-city-readiness.md](../test-reports/any-city-readiness.md)), using the pre-import of [any-city-staging.md](any-city-staging.md) when `any_city_mode` is on: create the trip, generate, edit once, check the costs and warnings. Record each city's generation ID, `outcome` and `model_id`.
9. Daily cost look: AWS Billing, Cost Explorer, daily granularity, the last 7 days. Note the day's total in the log's Note column.

**After the window: the course rule**

10. **Production stays up and reachable from IMP-801 until the course evaluation ends.** Do not stop, scale down or delete the production services or the production database after the window. Only staging may be stopped (the stop order above).
11. Until the evaluation ends, do the daily cost look (step 9) and act on any AWS budget alert e-mail the same day. If cost has to be cut, stop staging first. Production is only scaled down with a team decision.
12. Teardown: on a date after the course evaluation ends, to be filled in by Kirtan once the evaluation date is known (`YYYY-MM-DD`), run the pause and tear-down steps of [deployment-guide.md](deployment-guide.md) §8 and [aws-setup.md](aws-setup.md) §15, and log it above.
13. The live production URL goes into the course links file under `docs/course/` that the submission ZIP reads.

### 8.2 Deploy window of 1 December 2026 (IMP-801)

Run by Kirtan, in this order. Every step is **Not verified, run by Kirtan**; record each result in the log above. Stop at the first FAIL.

1. **Pre-deploy check (read-only).** `scripts/predeploy_check.sh staging`. Every line is PASS or INFO. It checks the repository variables, the any-city state with `STAGING_WIKI_USER_AGENT`, the SSM parameter names the template references (names only, never values), and migration head `0010`.
2. **Deploy staging.** `gh workflow run deploy-staging.yml --ref main -f simulate_release_failure=false`. Wait for a green run.
3. **Migrations to 0010.** The release task runs `alembic upgrade head`. In its log, `release: migrations` is followed by `release: done`. Then `/health/ready` on staging reports migration `0010`.
4. **Smoke.** The workflow's smoke step is green. Repeat it by hand if needed: `make smoke URL=<staging API URL> ARGS='--web-origin <staging web origin>'`.
5. **RAG index.** The release task runs `python -m app.rag.index --strict` (`make rag-index` inside the image). A `warning: embedding provider unavailable` line means the index is incomplete. Run the release task again after the embedding quota resets.
6. **Pre-import the demo cities** with [any-city-staging.md](any-city-staging.md): Jaipur, Udaipur, Mumbai, Kyoto, then the small town (ACC-21). Import one city at a time, because each import embeds its chunks against the daily Gemini embedding quota. In RUN-107, Jaipur needed 354 chunks and Udaipur 118, and Kyoto stopped at 320 of 399 when the quota ran out ([live-local-2026-11-28b.md](../test-reports/live-local-2026-11-28b.md)).
   - Before the next city, check that the previous one is fully embedded.
   - After `provider_quota_exhausted`, stop importing until the daily quota resets (midnight Pacific time). Then run the CLI again on the partial city; it prints `embedded_on_re_run`.
7. **Acceptance checks.** ACC-20 to ACC-23 on staging, recorded in [any-city.md](../acceptance/any-city.md), together with §8.1 steps 5 to 8.
8. **Production deploy from the tag.**
   - Tag the staging commit: `git tag vX.Y.Z <sha> && git push origin vX.Y.Z`.
   - Run `scripts/predeploy_check.sh production vX.Y.Z`. It also checks that staging built that commit's images.
   - Run `gh workflow run deploy-production.yml -f tag=vX.Y.Z` and approve the `production` environment.
   - Set `PRODUCTION_FEATURES_DISABLED=!any_city_mode` only if every IMD-220 (c) condition holds. Otherwise production ships OFF ("built but disabled", IMD-215).
   - Repeat steps 5 and 6 on production when the switch is ON.
9. **Keep production up until the course evaluation ends** (§8.1 step 10). Only staging may be stopped.

## 9. Rollback alarm (IMD-139)

**Current alarm (as observed on 9 November 2026).** Each Express Mode service has the alarm `default/<service>/RollbackAlarm`. It fires when the share of 4xx and 5xx responses is above 1 % in 2 of 3 minutes, and a firing alarm rolls the deployment back. Because 4xx responses count, ordinary client errors (for example 401 without a token, 404, 422) can roll a healthy deployment back.

**Target (IMD-139).** For the web and API services, count only 5xx responses and failed health checks, not 4xx. The health-check rollback stays on. No change is made yet: Kirtan applies it once the place where Express Mode keeps this configuration is confirmed.

**Inspect the alarms (read-only):**

`aws cloudwatch describe-alarms --alarm-name-prefix default/group12- --query 'MetricAlarms[].{name:AlarmName,state:StateValue,threshold:Threshold,operator:ComparisonOperator,periods:EvaluationPeriods,datapoints:DatapointsToAlarm}' --output table`

Run it with `--query 'MetricAlarms[].Metrics'` instead to see the metrics the alarm adds up. Where the alarm is configured, and how to change it, is to be confirmed by Kirtan in the next staging window.

## 10. Any-city mode addendum (Amendment A2 §7.2; IMP-733)

Any-city mode is OFF by default, and its routes answer 404 then. Turning it on for staging or production is a configuration change, set by Kirtan as the AWS account owner. Since IMP-801, staging defaults to ON (IMD-220 b): `deploy-staging.yml` uses `!any_city_mode` when `STAGING_FEATURES_DISABLED` is unset. Production stays OFF until Kirtan sets `PRODUCTION_FEATURES_DISABLED` after the IMD-220 (c) checks.

**Switch.**

- The token `!any_city_mode` goes into the repository variable `STAGING_FEATURES_DISABLED`, comma-separated with any cut-list names already there.
- That one variable reaches both sides:
  - the API, as `FEATURES_DISABLED` (`infra/aws/services/api.staging.json.tmpl`);
  - the web build argument `NEXT_PUBLIC_FEATURES_DISABLED` (`deploy-staging.yml`).
  Both must carry the token, so a redeploy rebuilds the web image.
- An explicit `any_city_mode` in the list wins and keeps the mode OFF (A2 §3.1).

**Variables (plain task-definition environment; none is a secret, IMD-102).**

| Name | Default | Staging value with the switch ON |
| --- | --- | --- |
| `LIVE_DATA_PROVIDER` | `FAKE` | `LIVE` (start-up refuses `FAKE` in staging and production with the switch ON) |
| `WIKI_USER_AGENT` | empty | Repository variable `<ENV>_WIKI_USER_AGENT` (app name + team contact, for example `AITravelPlanner/1.0 (contact: <team address>)`); required with `LIVE` and the switch ON, never a placeholder. The API refuses to start without it |
| `NOMINATIM_BASE_URL` | `https://nominatim.openstreetmap.org` | default (`https://` only) |
| `OVERPASS_BASE_URL` | `https://overpass-api.de/api/interpreter` | default (`https://` only) |
| `NOMINATIM_TIMEOUT_S` | 10 | default |
| `OVERPASS_TIMEOUT_S` | 90 | default |
| `OVERPASS_RETRY_BUDGET_S` | 120 | default (IMD-226) |
| `OVERPASS_FALLBACK_URLS` | `https://overpass.private.coffee/api/interpreter` | default (`https://` only; `none` turns the backups off; IMD-226) |
| `OVERPASS_FALLBACK_TIMEOUT_S` | 45 | default (IMD-226) |
| `MEDIAWIKI_TIMEOUT_S` | 10 | default |
| `LIVE_MIN_USABLE_PLACES` | 40 | default |
| `LIVE_DATA_TTL_DAYS` | 30 | default |
| `LIVE_DAILY_IMPORTS_PER_USER` | 5 | default |
| `LIVE_DAILY_IMPORTS_GLOBAL` | 50 | default (IMD-217) |

No new `NEXT_PUBLIC_*` name is added. The names and defaults are in `.env.example`.

**One API task while ON.** The outbound spacing and the circuit breakers of the live-data services are per process (A2 §7.3), and imports are serial in one process. Keep the API service at one running task while the switch is ON (IMD-12).

**Pre-import.** Before a demo, import the demo cities with the CLI in a one-off task (`python -m app.places.live_import --query "<city>"`). The runbook is [any-city-staging.md](any-city-staging.md).

**Rollback.** Remove `!any_city_mode` from `STAGING_FEATURES_DISABLED` and deploy. The routes answer 404, the city search disappears, curated trips are unchanged, and no data is deleted. `LIVE_DATA_PROVIDER` can stay `LIVE`: it has no effect with the switch OFF.

**Production.** The same names apply to the production service: `infra/aws/services/api.production.json.tmpl` and `web.production.json.tmpl` (IMP-801). Kirtan creates the production services; `infra/aws/06_services.sh` creates the staging ones only.

## 11. Google sign-in provider (IMD-232)

demo-web's sign-in and sign-up pages offer **Continue with Google** in place of the magic link. Email and password stay as they are. The browser calls Supabase Auth's `signInWithOAuth` with provider `google`, and Google sends the traveller back to the page they asked for (`redirectTo` is the web origin plus the safe `next` path, else `/dashboard/`). The demo-web client uses the implicit flow, so the session arrives in the URL fragment and is stored when the page loads. There is no API, contract, migration or environment-variable change.

Until the steps below are done, the provider is off and the button shows "Google sign-in is not available right now. Use email and password." before leaving the page. demo-web reads `external.google` from Supabase's public `/auth/v1/settings` to decide this.

**Secret.** The Google client secret is entered only in the Supabase dashboard. It never goes in the repository, a workflow, SSM, an image or `.env.example`. The client ID is not secret, but it is also kept only in the dashboard.

Steps for the Supabase project owner (Kirtan):

1. **Google Cloud: OAuth consent screen.** In the team's Google Cloud project, under Google Auth Platform → Branding and Audience, set the app name "TripBook", a support email and the developer contact. Use the scopes `openid`, `email` and `profile` only. **Publish** the app ("In production"), so that accounts outside the test-user list can sign in. These scopes need no Google verification.
2. **Google Cloud: OAuth client.** Under Clients → Create client, choose **Web application**:
   - Authorized JavaScript origins: the production and staging web origins (`<PRODUCTION_WEB_ORIGIN>`, `<STAGING_WEB_ORIGIN>`).
   - Authorized redirect URIs: the Supabase callback only, `https://<project-ref>.supabase.co/auth/v1/callback`. The dashboard shows it under Authentication → Sign In / Providers → Google ("Callback URL").
   - Copy the client ID and client secret straight into step 3. Do not save them anywhere else.
3. **Supabase: Google provider.** Under Authentication → Sign In / Providers → Google, turn the provider on and paste the client ID and client secret. Save.
4. **Supabase: URL configuration.** Under Authentication → URL Configuration:
   - Site URL: `<PRODUCTION_WEB_ORIGIN>`.
   - Redirect URLs: add `<PRODUCTION_WEB_ORIGIN>/**` and `<STAGING_WEB_ORIGIN>/**`. `**` lets the return reach any page named by `next`, for example `/trips/<id>/costs/`.
   - Keep the existing `/auth/callback` entries (section 5).
   - Add `http://localhost:3000/**` only to a development project, never to production.
5. **Check (operator).** Open `<WEB_ORIGIN>/sign-in/?next=/profile/` in a private window and choose **Continue with Google**. Pick an account and accept the consent screen. You should land on `/profile/`, signed in, with the Google name and its initials in the header and on the profile card. Then sign out and repeat from `/sign-up/`: the dashboard opens. Record the result in the RUN-141 part record. Until then it is **not verified**.

**Rollback.** Turn the Google provider off in Supabase (step 3). The button then shows the "not available" message, and email and password sign-in keep working. The local Supabase stack (`supabase/config.toml`) keeps Google off.

## 12. Supabase auth settings (RUN-147)

The production Supabase project uses these Authentication settings. demo-web checks the same rules in the browser (`apps/demo-web/lib/validation.ts`), so a traveller is not surprised by a server rejection. Change them only together with that file.

Settings in the Supabase dashboard (Kirtan):

1. **Confirm email: ON** (Authentication → Sign In / Providers → Email). A new account must confirm its address before it can sign in. demo-web keeps the screen "Account created. Check your email (and Spam) to confirm it, then sign in." with a **Resend confirmation email** button, which waits 60 s after each send. A sign-in before confirmation shows "Confirm your email first — check your inbox and Spam." with the same button.
2. **Custom SMTP: required** (Authentication → Emails → SMTP Settings). The built-in sender only delivers to members of the Supabase organisation, so real travellers would never get the confirmation email. The project uses a Gmail account with an app password. The app password is entered only in the dashboard. It never goes in the repository, a workflow, SSM, an image or `.env.example`. If sending fails, demo-web shows "We couldn't send the confirmation email right now. Try again in a minute."
3. **Passwords** (Authentication → Sign In / Providers → Email): minimum length **8**, requirements **"Lowercase, uppercase letters, digits and symbols"**. demo-web also caps passwords at 72 characters (the bcrypt limit), rejects leading or trailing spaces and a password that contains the email or its local part, and shows a live checklist under the field. If Supabase still rejects a password as weak, demo-web shows Supabase's own message.
4. **Email rate limit: 60 per hour** (Authentication → Rate Limits → "Rate limit for sending emails"). This needs custom SMTP; the built-in sender's limit is much lower.
5. **Test accounts.** Delete the accounts made while testing the confirmation flow (Authentication → Users), so that only real accounts remain.
6. **After the course evaluation**, delete the Gmail app password in the Google account (Security → App passwords) and turn custom SMTP off, or replace it with a team-owned sender.

**Local stack.** `supabase/config.toml` sets `minimum_password_length = 8` and `password_requirements = "lower_upper_letters_digits_symbols"`, the same as production. Local email confirmation stays off (`enable_confirmations = false`), so local E2E runs are not blocked by an email. The E2E helpers create passwords that meet the rules (`Pw-<uuid>`).

**Rollback.** Turning Confirm email off lets new accounts sign in at once; demo-web then gets a session on sign-up and does not show the confirmation screen. Lowering the password rules in the dashboard does not need a code change, because the browser rules are stricter, not looser.
