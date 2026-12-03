# Infrastructure audit

Audit date: 3 December 2026. Method: review of `infra/aws/` (set-up scripts and ECS service templates), the Dockerfiles and signed-out probes of the two production origins. **The AWS account itself was not inspected** (no credentials; the project rules §6 says the `infra/aws/` scripts are run only by the account owner). Every "as scripted" row must be confirmed in the AWS console.

## Hosting

| Check | Evidence | Result |
| --- | --- | --- |
| Region and services | ap-south-1; ECS Express Mode on Fargate; ECR; RDS; SSM Parameter Store; CloudWatch Logs | As scripted |
| TLS on both public origins | HTTPS answered with a valid certificate (AWS-managed endpoint); TLS versions and ciphers not scanned | Pass for HTTPS; cipher policy **not verified** |
| HTTP → HTTPS | `http://` → 502, no redirect | **Fail: SEC-09 (Low)** |
| Security response headers at the edge | None in production | **Fail: SEC-01**, fixed in the application on this branch (headers travel with the app, so no load balancer change is needed) |
| Secrets | `DATABASE_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `ORS_API_KEY` reach the API only as ECS `secrets` SSM references (`services/api.production.json.tmpl`, `secrets` block); plain `environment` holds no secret | Pass |
| Public configuration | Model ids, caps, timeouts and public URLs are plain environment values | Pass (none is secret) |
| Containers run as non-root | API user `app` uid 10001 (`apps/api/Dockerfile`); web user `node` | Pass |
| Container contents | Multi-stage builds; the API image copies the app, migrations (for the release task), scripts and data, not the tests | Pass |
| Image scanning | No scan step in CI; ECR scan-on-push state unknown | **Not verified** (AWS access) |
| Base images | `python:3.12-slim`, `node:22-slim` by tag, not digest | Low (see DEPENDENCY_AUDIT) |
| Health checks | API `/health`, web `/` (`services/*.production.json.tmpl:6`) | Pass |
| Scaling and redundancy | 1 task per service, 0.25 vCPU / 512 MB | Low for the course release (PERFORMANCE_AUDIT PERF-2) |
| Database network | RDS not public; port 5432 only from the API service's security group | Pass (as scripted) |
| Database credentials | API uses the master user | **Fail: SEC-15 (Medium)** |
| Backups | 1 day retention, single AZ, encryption not set in script | **SEC-16 (Low)**, not verified live |
| Logs | JSON to CloudWatch log groups `/ecs/group12-*-production`; retention period not set in the templates | **Not verified**: set a retention (for example 30 days) so logs with user hashes do not live forever |
| Alarms | None found in `infra/aws/` | **Not verified** (matrix §7) |
| IAM | Execution and infrastructure roles referenced by ARN; their policies are not in the repository | **Not verified** (AWS access) |
| WAF | None configured | Informational: consider AWS WAF managed rules on the load balancer before a public launch |

## What the account owner should check (read-only, about 30 minutes)

1. RDS: `StorageEncrypted`, backup retention, public access off, parameter group `rds.force_ssl = 1`.
2. ECS: task role and execution role policies are least privilege (execution role: ECR pull, SSM `GetParameters` on `/group12/production/*`, logs).
3. Load balancer: TLS policy (TLS 1.2+), add an HTTP→HTTPS redirect.
4. ECR: scan on push on; look at the latest image findings.
5. CloudWatch: log retention; an alarm on 5xx count and on the health check.
6. IAM OIDC role for GitHub: trust policy limited to this repository and the `production` environment.
