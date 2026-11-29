# Main readiness before staging — 2026-11-29 (RUN-112)

Commit checked: `main` at `dcf18e1` (docs(decisions): IMD-224 prompt v5 not activated).

| Step | Check | Result |
| --- | --- | --- |
| 1 | `make check` (local, compose DB) | PASS. Lint `All checks passed!`; mypy `Success: no issues found in 140 source files`; openapi-check up to date; unit `2011 passed, 1 warning in 32.87s`; contract `122 passed, 2 deselected, 1 warning in 23.03s`. The first test-api run gave `3 failed, 695 passed` (the three CLI tests in `tests/api/test_live_import_jobs.py` tried to reach the Gemini host; see N5). Re-run with `AI_PROVIDER=MOCK make test-api ARGS='tests/api/test_live_import_jobs.py'`: `698 passed, 1 warning in 450.45s (0:07:30)`. CI on `dcf18e1` is green: https://github.com/het-lathiya/Group12/actions/runs/46272519945 |
| 2 | `npm ci` + `next build` (apps/web, Next 16.4.5) | PASS. `added 900 packages, and audited 901 packages in 25s` (14 moderate advisories reported by npm); `✓ Compiled successfully in 6.9s`, 17/17 static pages |
| 3 | E2E on `main` (`e2e.yml`) | PASS. `completed success`: https://github.com/het-lathiya/Group12/actions/runs/46274982159 |
| 4 | gitleaks over full history (`--all`, redacted) | 1 finding (FOUND): `apps/demo-web/deploy/aws-deploy.sh`, commit `dbea297`, rule `generic-api-key`. The flagged value is an `API_HOST=` ECS endpoint hostname, not a key, and the commit is only on branch `demo-frontend-test`, not on `main`. No `.env` file is tracked (only `.env.example` and `apps/web/.env.local.example`) |
| 5 | `make submission-zip` (dry run, `dist/`, not committed) | PASS. `files=1195 course_pdfs=21 source_files=1132 bytes=14037186`; `Submission safety check: PASS (1195 files checked)`; `ZIP integrity: PASS; forbidden paths: none; key-prefix scan: PASS` |
| 6 | Alembic | PASS. `alembic heads`: `0009 (head)`; history is linear `<base> → 0001 → … → 0009`; `make db-bootstrap` on the compose DB URL then `alembic current`: `0009 (head)` |

## Notes

- N5: the CLI import tests in `tests/api/test_live_import_jobs.py` read the provider from the local `apps/api/.env`; the tests should force `AI_PROVIDER=MOCK`.
- `make db-migrate` uses `DATABASE_URL` from `apps/api/.env`, so on this machine it does not reach the compose DB; use the compose URL (`localhost:5432/travel_test`) as CI does.
- The gitleaks finding on `demo-frontend-test` exposes an endpoint hostname only; the team may delete the branch or add a gitleaks allow entry.
