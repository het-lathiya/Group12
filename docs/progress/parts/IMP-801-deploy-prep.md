# IMP-801 · deploy-prep part (production template, any-city web env, pre-deploy check)

- Card: IMP-801 (prep only; 0 points in this run)
- Run id: RUN-110A
- Owner: Kirtan (chaudhari kirtan sandipbhai)
- Status: PR_OPEN candidate on `chore/deploy-prep-docs`
- Base commit: 03bd855 (on `main`)
- Traces to: IMD-102, IMD-220, IMD-222, IMD-223; A1 §4; A2 §7.2

## Changed files

- `infra/aws/services/api.production.json.tmpl`, `web.production.json.tmpl` (created: the staging templates with production names, SSM path `/group12/production/`)
- `infra/aws/services/api.staging.json.tmpl`: `WIKI_USER_AGENT` from `${STAGING_WIKI_USER_AGENT}` instead of a placeholder the API refuses with any-city ON
- `.github/workflows/deploy-staging.yml`: `STAGING_FEATURES_DISABLED` defaults to `!any_city_mode` (IMD-220 b), and `STAGING_WIKI_USER_AGENT` is passed through
- `.github/workflows/deploy-production.yml`: `PRODUCTION_WIKI_USER_AGENT` is passed through; the any-city state stays a variable (IMD-220 c)
- `infra/aws/06_services.sh`, `infra/aws/env.sh.example`: optional `STAGING_WIKI_USER_AGENT`
- `scripts/predeploy_check.sh` (created): read-only PASS/FAIL/INFO checks
- `docs/guides/deployment.md` §8.2 (1 December window), §10; `docs/guides/any-city-staging.md`; `docs/secrets.md`

## Commands

- `shellcheck scripts/predeploy_check.sh`: no output (clean)
- `actionlint .github/workflows/deploy-staging.yml .github/workflows/deploy-production.yml`: no output (clean)
- `envsubst < <template> | jq -e .` for the four templates: `OK` for each
- `PATH=<stubs>:$PATH scripts/predeploy_check.sh staging`: PASS/FAIL/INFO lines, `exit=1` with the stubbed missing values

## Acceptance

- **The production template has the fallback and Groq model variables, every secret as SSM, and WIKI_USER_AGENT: verified** by diff against staging and by an `envsubst | jq -e` render of all four templates.
- **No `api.openrouteservice.org` in infra or workflows: verified** by grep. The host is in `app/routing/client.py` (`api.heigit.org`), and there is no ORS base URL setting.
- **Pre-deploy check: verified** with fake `aws` and `gh` commands. It needs real credentials, so it is **not verified** against the account (run by Kirtan).
- **shellcheck and actionlint clean: verified**.

## Proposed decisions

- New repository variables `STAGING_WIKI_USER_AGENT` and `PRODUCTION_WIKI_USER_AGENT` (registered in `docs/secrets.md`). The staging value was a placeholder in the template, which the API refuses with any-city ON (`config.py`, TC-462).

## Open issues

- `infra/aws/06_services.sh` creates staging services only. Kirtan creates the production services.
- Production images are rebuilt by the production workflow. The pre-deploy image check only confirms that staging built the same commit.

## Blockers

none
