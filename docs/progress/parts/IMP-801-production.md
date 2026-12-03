# IMP-801 · Production deployment record (v1.0.0-rc3)

| Field | Value |
| --- | --- |
| Card | IMP-801 (production deployment, smoke tests, release-candidate tag) |
| Part | production |
| Owner | chaudhari kirtan sandipbhai (Kirtan) |
| Run | RUN-140B.1 |
| Base commit | `bda83b7` (`origin/main`, 3 December 2026) |
| Status | Recorded; production acceptance items marked below |

The run had no operator evidence file (`RC3_EVIDENCE_FILE: none`). Every value below comes from the repository, the GitHub repository variables (`gh variable list`, non-secret) or a GitHub Actions run log, and its source line is quoted. A value with no such source is **not verified**. No secret, key or environment value other than public URLs and non-secret switches is copied here.

## Production values

| Item | Value | Source line |
| --- | --- | --- |
| Production web URL | `https://gr-7fc38db4bd524b78b0bb8503a8931e01.ecs.ap-south-1.on.aws` | `gh variable list`: `PRODUCTION_WEB_ORIGIN	https://gr-7fc38db4bd524b78b0bb8503a8931e01.ecs.ap-south-1.on.aws	2026-11-30T18:14:40Z` |
| Production API URL | `https://gr-c171a94ca0a143cb8ed90a1d07983b34.ecs.ap-south-1.on.aws` | `gh variable list`: `PRODUCTION_API_URL	https://gr-c171a94ca0a143cb8ed90a1d07983b34.ecs.ap-south-1.on.aws	2026-11-30T18:16:50Z` |
| Release tag and SHA | `v1.0.0-rc3` on `46b07576cea3c84cc4ccbd711a8d073aeb8754a8` | `git ls-remote --tags origin`: `46b07576cea3c84cc4ccbd711a8d073aeb8754a8	refs/tags/v1.0.0-rc3`; [Deploy production 46978361621](https://github.com/het-lathiya/Group12/actions/runs/46978361621): `TAG: v1.0.0-rc3`, `HEAD is now at 46b0757 docs(demo-web): RUN-141 part record step 2`, `deploying 46b07576cea3c84cc4ccbd711a8d073aeb8754a8` |
| Commit deployed by run 46978361621 | `46b0757` (tag `v1.0.0-rc3`); the run's `headSha` is `bda83b7` | `gh run view 46978361621 --json headSha,displayTitle`: `{"displayTitle":"Deploy production","event":"workflow_dispatch","headSha":"bda83b7034b1341eb07655313d78871b7b66013a"}`. `headSha` is the `main` revision the manually started workflow ran from. The run then checked out the tag and built both images from it: `HEAD is now at 46b0757`, `deploying 46b07576cea3c84cc4ccbd711a8d073aeb8754a8`, image tags `group12-api:46b0757…` and `group12-web:46b0757…`. `git diff --name-only 46b0757 bda83b7` lists only files under `docs/`, so production application code equals `bda83b7`'s. Records that say production runs `bda83b7` mean this same code; the deployed commit is `46b0757` |
| Staging first | Staging deployed the same SHA before production | [Deploy staging 46973906089](https://github.com/het-lathiya/Group12/actions/runs/46973906089) (started 2026-12-02T21:24:02Z, success): `ref: 46b07576cea3c84cc4ccbd711a8d073aeb8754a8`, `5 passed in 1.43s` at 21:47:36Z. Production run 46978361621 started at 2026-12-02T21:48:43Z |
| Migration head 0010 | Applied on staging and production | Staging release task: `INFO  [alembic.runtime.migration] Running upgrade 0009 -> 0010, 0010 place image and OSM link columns (IMD-230).` Production release task: the same line at 2026-12-02T21:52:00Z |
| RAG index (release task) | Index run with no error | Production and staging: `rag-index: documents=118 chunks=189 embedded=0 inactive=0 warnings=0 errors=0` |
| Re-import results (demo cities) | **not verified** | No evidence file and no run log records a city re-import on rc3 |
| Smoke result | Passed on staging and production | Production: `tests/smoke/test_deployed.py .....` and `============================== 5 passed in 1.77s ===============================`; step "Smoke test and CORS check: success" |
| Production switch and web directory | Any-city on (`!any_city_mode`), demo-web | `gh variable list`: `PRODUCTION_FEATURES_DISABLED	!any_city_mode	2026-12-01T19:09:35Z`; `PRODUCTION_WEB_APP_DIR	apps/demo-web	2026-11-30T13:07:09Z` |
| Provider and prompt | GEMINI, template v5 | `infra/aws/services/api.production.json.tmpl` lines 30 and 37: `"AI_PROVIDER", "value": "GEMINI"`, `"PROMPT_TEMPLATE_VERSION", "value": "v5"` |
| Daily cap setting | 10 generations per user, 200 global; 5 live imports per user, 50 global | `infra/aws/services/api.production.json.tmpl` lines 40, 41, 53, 54: `AI_DAILY_GENERATIONS_PER_USER` `10`, `AI_DAILY_GENERATIONS_GLOBAL` `200`, `LIVE_DAILY_IMPORTS_PER_USER` `5`, `LIVE_DAILY_IMPORTS_GLOBAL` `50` |
| Google sign-in on production | Operator input `GOOGLE_SIGNIN_LIVE: yes` | Operator statement in the run inputs only. No test output or screenshot is in the repository; the repository evidence is **not verified** |
| Final tag `v1.0.0` | **not verified** | `git ls-remote --tags origin` lists `contract-v1`, `v1.0.0-rc2` and `v1.0.0-rc3` only |

## Offline evaluation on this commit

`python -m app.evaluation.run --dataset trips/v1 --provider MOCK` (the `make eval PROVIDER=MOCK DATASET=trips/v1` command, run with `APP_ENV=test AI_PROVIDER=MOCK`, output to a scratch folder, not committed) at `bda83b7`:

`evaluation 20261203T070407Z-mock: 45 attempts, written to <scratch>/eval-mock`

From `scores.json`: schema valid 45/45, place IDs valid 45/45, no duplicate places 45/45, usable 45/45, errors 0. The MOCK adapter checks the pipeline only, not model quality. The live numbers keep their original dates: [final-baseline.md](../../../eval/reports/final-baseline.md) (19 and 20 November) and [live-final-2026-12-01.md](../../test-reports/live-final-2026-12-01.md) (1 December). No live provider was called.

## Not done in this record

- Demo-city re-import, staging ACC-01 to ACC-23 and the deployed security rows have no new evidence.
- `docs/guides/deployment.md` has no stale URL or tag line, so it is unchanged.
