# Database audit

Audit date: 3 December 2026. Method: review of `apps/api/migrations/sql/0001`–`0010`, the ORM models, the repositories, `infra/aws/02_rds.sh` and `infra/aws/04_ssm.sh`; the CI suites run against a real migrated PostgreSQL 16 with pgvector. **The production database was not touched**: no connection, no query, no destructive test (audit rule). The RDS instance's live settings were not read (no AWS access).

## Schema and integrity

| Check | Evidence | Result |
| --- | --- | --- |
| Schema only through versioned migrations, one Alembic head | `migrations/sql/` + `versions/`; `tests/api/test_schema_drift.py` compares ORM and database | Pass (CI) |
| Foreign keys and cascades on owned data | `0003_accounts_trips.sql`, `0004_ai_and_plan.sql` (`on delete cascade` from trips to days, items, warnings, versions) | Pass |
| Money stored as numeric, not float, never negative | `numeric(10,2)` and `numeric(12,2)` with `check (… >= 0)` (`0002_reference_data.sql:56-57`, `0003_accounts_trips.sql:30`, `0004_ai_and_plan.sql:80-81`); API returns two-decimal strings | Pass |
| Timestamps in UTC (`timestamptz`) | Migrations | Pass |
| One transaction per edit and per generation result | Specification §7; `itinerary/` and `generation/` services | Pass (API tests) |
| Optimistic concurrency on itinerary edits | `plan_revision` checked on every edit | Pass (API tests) |
| SQL injection | All queries through SQLAlchemy with bound parameters, vector queries only in `rag/repository.py`; no string-built SQL found (`text(f"…")` search: none) | Pass |

## Access control in the database

| Check | Evidence | Result |
| --- | --- | --- |
| Row-level security enabled on every MVP table | `0005_mvp_security.sql:24-38` (15 tables), `0007_rag_store.sql` | Pass |
| Owner policies on owned tables; read-only policies on reference tables | `0005_mvp_security.sql:41-69` | Pass |
| Browser roles cannot write reference data | `0005_mvp_security.sql:73` revokes from `anon` and `authenticated` | Pass |
| RLS policies behave as written | `tests/authz/test_rls.py` sets `request.jwt.claim.sub` and checks reads as another user return nothing | Pass (CI) |
| **The API's own queries are limited by RLS** | The production `DATABASE_URL` is built with the RDS **master user** (`infra/aws/04_ssm.sh:56-66`), and the API never switches role (`SET ROLE` search: none). The master user owns the tables, so RLS does not apply to API traffic; ownership is enforced only by the repositories' `user_id` filters | **Fail: SEC-15 (Medium)** |

RLS still matters on the local Supabase stack, where the browser roles exist. On RDS nothing but the API connects, so the repository filters (tested by `test_ownership.py`) are the real control and the RLS layer is not a second line in production.

## Operations and resilience

| Check | Evidence | Result |
| --- | --- | --- |
| Not publicly reachable | `02_rds.sh:73` `PubliclyAccessible: False`; TCP 5432 allowed only from the API service's security group (`02_rds.sh:31`, `06_services.sh:128-129`) | Pass (as scripted; live setting not read) |
| TLS to the database | `04_ssm.sh:65` `sslmode=require` | Pass (as scripted) |
| Deletion protection | `02_rds.sh:75` | Pass (as scripted) |
| Encryption at rest | `StorageEncrypted` is not set in `02_rds.sh:62-77` | **Not verified: SEC-16** (check the instance in the console) |
| Backups and restore | `BackupRetentionPeriod: 1` (one day of point-in-time recovery); single AZ (`MultiAZ: False`); no restore drill recorded | **Low: SEC-16**; restore not tested |
| Master password handling | Read from standard input, never in an argument list (`02_rds.sh:57-59`, `04_ssm.sh:59`) | Pass |
| Indexes on hot paths | Owner and trip foreign keys indexed; `rag_chunks` vector index (`0007`) | Pass (code); query plans on production data not measured |
| Data retention and deletion | Deleting a trip cascades to its plan; deleting the account is done in Supabase Auth, and `profiles` rows reference `auth.users` | Pass with note: the account deletion path in production was not tested |

## Findings added to the register

- **SEC-15 · Medium** · API connects as the RDS master user, so RLS is bypassed and a SQL bug in the API would have full database rights. Remediation: create an `app_api` role with only `select/insert/update/delete` on the application tables (no DDL, not the owner), store its URL in SSM, and keep the master user for migrations only. Optional: `force row level security` with `set_config('request.jwt.claim.sub', …)` per transaction to make RLS a real second layer. Infrastructure and migration change: project owner. **Open.**
- **SEC-16 · Low** · Backup retention is one day, single AZ, and encryption at rest is not set in the script. Remediation: check `StorageEncrypted` on the live instance (encryption cannot be turned on in place; it needs a snapshot copy and restore), raise retention to 7 days, run one restore drill into a scratch instance. **Open (needs AWS access).**
