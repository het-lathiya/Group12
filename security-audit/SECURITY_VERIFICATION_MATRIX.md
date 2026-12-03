# Security verification matrix

Audit date: 3 December 2026. Standards: OWASP ASVS 4.0.3 Level 2 (by chapter), OWASP Top 10 2021, OWASP API Security Top 10 2023, OWASP Top 10 for LLM Applications 2025, CWE Top 25 (2024, the entries that apply to a Python and TypeScript web app), secure authentication and session handling, and the secure development lifecycle.

**Result values.** *Pass*: a test or probe ran and the control held. *Fail*: it ran and the control was missing (the finding ID says what was done). *Not tested*: no test ran; the "Needs" column says what is required: **PT** a manual penetration test, **CR** team test credentials, **SP** a specialist, **PA** access to the AWS account or Supabase dashboard (project owner).

Passing rows here do **not** make the application completely secure. Automated scans, code review and signed-out probes cannot find every weakness, especially business-logic and chained attacks.

Evidence abbreviations: *Prod* = single read-only request to production, signed out; *CI* = the CI suites on `main` (`7b3658d`: API `711 passed`, authz `91 passed, 14 skipped`, unit `2153 passed`, contract `126 passed`, web `376` and demo-web `235 passed`, E2E green); *Code* = code review with file reference; *Branch* = tests run on `fix/security-headers-audit`.

## 1. OWASP ASVS 4.0.3 Level 2 (by chapter)

| ID | Requirement area | Procedure | Actual test | Evidence | Result | Severity | Remediation status | Needs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V1.1 | Secure SDLC, threat model | Look for design and threat documents | Read `docs/spec/`, `docs/architecture.md` | Specification §8 AI rules, decision register, trust boundaries in ARCHITECTURE_AUDIT | Pass | — | — | — |
| V1.4 | Central access control | Check one enforcement point | Code + CI | `app/main.py:101` router-level `Depends(current_user)`; `test_route_inventory.py` | Pass | — | — | — |
| V2.1 | Password security | Check password length, breached-password check | Not possible in code (Supabase Auth) | — | Not tested | — | — | PA |
| V2.2 | Anti-automation on sign-in | Check lockout and rate limit | Not possible in code | — | Not tested | — | — | PA, PT |
| V2.5 | Credential recovery | Check reset flow | — | — | Not tested | — | — | CR, PT |
| V2.8 | MFA | Check | Code | Not offered | Not applicable at L2 for this app (no MFA requirement in the specification) | Info | — | — |
| V3.2 | Session binding | Token issued only after auth | Code | Supabase issues tokens; API is stateless | Pass | — | — | — |
| V3.3 | Session termination | Sign-out, expiry | Code | `signOut` clears storage; access token valid until `exp` | Pass with note | Info | — | — |
| V3.4 | Cookie-based session attributes | Check cookies | Code | No session cookies; token in `localStorage` | Not applicable; see SEC-06 | Medium | Open (SEC-06) | — |
| V3.5 | Token-based sessions | Verify signature, `exp`, `iss`, `aud`, algorithm list | Code + Prod + CI | `auth/tokens.py:103-115`; `alg: none` and garbage tokens → 401 | Pass | — | — | — |
| V4.1 | Access control enforced server-side | Every route | Prod + CI | 38/38 operations → 401 signed out | Pass | — | — | — |
| V4.2 | Object-level access (IDOR) | User B against user A's resources | CI | `test_ownership.py` TC-063, TC-064, TC-346, TC-348 | Pass | — | — | Production retest: CR |
| V4.3 | Admin interfaces | Look for them | Code + Prod | None; `/docs` 404 in production | Pass | — | — | — |
| V5.1 | Input validation | Schemas at the boundary | Code + CI | Pydantic models, most `extra="forbid"`; notes ≤ 1000, must-visit ≤ 10 | Pass | — | — | — |
| V5.2 | Sanitisation, no unsafe HTML | Search for raw HTML sinks | Code | No `dangerouslySetInnerHTML` in either app | Pass | — | — | — |
| V5.3 | Output encoding, injection | SQL built only with bound parameters | Code | SQLAlchemy Core/ORM; vector queries in `rag/repository.py` use bound parameters; Semgrep 0 injection results | Pass | — | — | Fuzzing: PT |
| V5.5 | Deserialization | Look for pickle, yaml.load, eval | Code + Bandit | None found | Pass | — | — | — |
| V7.1 | Log content | No secrets or personal data | Code + Semgrep | Redaction filter (`core/logging.py`), user hash in access log; Semgrep hit is a false positive | Pass | — | — | — |
| V7.4 | Error handling | No stack traces | Prod | Unknown routes and failures → §6.3 envelope | Pass | — | — | — |
| V8.1 | Sensitive data not cached | `Cache-Control` on API | Branch | `no-store` on `/api/v1` | Fail → fixed in code | High (part of SEC-01) | Fixed, not deployed | — |
| V8.3 | Personal data minimised | Check stored fields | Code | Profile: email, display name, preferences; no payment data | Pass | — | — | — |
| V9.1 | TLS for all traffic | Probe http and https | Prod | HTTPS works; HTTP → 502; HSTS missing | Fail | Low (SEC-09) + High (SEC-01) | HSTS fixed, not deployed; redirect open | TLS config scan: PA |
| V10.3 | Dependency integrity | Lock files, audits | CI + local | `uv.lock`, `package-lock.json`; pip-audit 0; npm audit runtime 0 | Pass | — | — | — |
| V11.1 | Business logic limits | AI and import caps | Code + CI | 10/user/day, 200 global, 5/50 imports | Pass | — | — | Abuse test: PT |
| V12.1 | File upload | Check | Code | No upload feature | Not applicable | — | — | — |
| V13.1 | API generic | Same auth on all API routes | Prod | 38/38 → 401 | Pass | — | — | — |
| V13.2 | RESTful | Methods restricted, JSON content type | Prod | `TRACE`/`DELETE /health` → 405 | Pass | — | — | — |
| V14.2 | Dependencies | Known-vulnerable components | Local scans | See DEPENDENCY_AUDIT | Pass (runtime) | Low (SEC-13, dev only) | Open | — |
| V14.3 | Unintended disclosure | Server banners, debug, version info | Prod | `server: uvicorn`, `X-Powered-By`, `/health/ready` detail | Fail | Low (SEC-02, SEC-03, SEC-08) | 02 and 03 fixed, not deployed; 08 open | — |
| V14.4 | HTTP security headers | Header check | Prod + Branch | None in production; all present on branch | Fail → fixed in code | High (SEC-01) | Fixed, not deployed | — |
| V14.5 | Request header validation, CORS | Foreign and `null` origin | Prod | No `Access-Control-Allow-Origin` for either | Pass | — | — | — |

## 2. OWASP Top 10 (2021)

| ID | Risk | Procedure and test | Evidence | Result | Severity | Status | Needs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | Broken access control | Signed-out probe of every operation; ownership tests | 38/38 → 401; `test_ownership.py` | Pass | — | — | CR for production retest |
| A02 | Cryptographic failures | TLS, token algorithms, secrets at rest | HTTPS only; JWKS ES256/RS256/EdDSA; secrets in SSM; HSTS missing | Fail (HSTS) | High (SEC-01) | Fixed, not deployed | RDS encryption check: PA |
| A03 | Injection (SQL, XSS, command) | Code search, Semgrep, Bandit | Bound parameters; no raw HTML sinks; `subprocess` fixed argv | Pass | — | — | PT for fuzzing |
| A04 | Insecure design | Threat model, limits, AI isolation | AI cannot choose ids outside the shortlist, prices from code | Pass | — | — | — |
| A05 | Security misconfiguration | Headers, banners, docs, CORS | Headers missing, banners present; docs off; CORS strict | Fail | High (SEC-01), Low | Fixed in code, not deployed | — |
| A06 | Vulnerable components | pip-audit, npm audit | 0 runtime; 14 moderate dev-only | Pass | Low (SEC-13) | Open | — |
| A07 | Identification and authentication failures | Token tests; Supabase settings | Token checks pass; Supabase policy not seen | Partly tested | — | — | PA, PT |
| A08 | Software and data integrity | Workflow review, lock files, action pinning | No `pull_request_target`; OIDC; tags not SHAs | Fail (minor) | Low (SEC-12) | Open | — |
| A09 | Logging and monitoring failures | Log format, request id, redaction | JSON logs with request id to CloudWatch; no alerting found in repo | Partly tested | — | — | PA (alarms) |
| A10 | SSRF | Look for user-controlled URLs fetched by the server | Outbound hosts fixed in code (Nominatim, Overpass, MediaWiki, ORS, Gemini, Groq); city search sends text, not URLs | Pass | — | — | PT |

## 3. OWASP API Security Top 10 (2023)

| ID | Risk | Test | Evidence | Result | Severity | Status | Needs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| API1 | Broken object level authorization | Ownership suite | TC-063, TC-064, TC-346 | Pass | — | — | CR |
| API2 | Broken authentication | Token tampering on production | 401 for every variant | Pass | — | — | — |
| API3 | Broken object property level authorization | Body `user_id`, unknown fields | TC-348; `extra="forbid"` | Pass | — | — | — |
| API4 | Unrestricted resource consumption | Body size, rate limits, AI caps | No body limit; limits per task; AI caps in DB | Fail | Medium (SEC-05), Low (SEC-10) | Open | Load test: SP |
| API5 | Broken function level authorization | Look for admin or role routes | None exist | Pass | — | — | — |
| API6 | Unrestricted access to sensitive business flows | Generation and import caps | Daily caps per user and global | Pass | — | — | PT |
| API7 | SSRF | As A10 | Fixed outbound hosts | Pass | — | — | — |
| API8 | Security misconfiguration | Headers, CORS, errors, methods | Headers missing in production | Fail | High (SEC-01) | Fixed, not deployed | — |
| API9 | Improper inventory management | Docs and old versions exposed | Docs off in production; one version `/api/v1`; contract committed | Pass | — | — | — |
| API10 | Unsafe consumption of APIs | Validation of Overpass, MediaWiki, ORS, model output | Parsed into schemas; model output validated; passages quoted as data | Pass | — | — | — |

## 4. OWASP Top 10 for LLM Applications (2025)

| ID | Risk | Test | Evidence | Result | Severity | Status | Needs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| LLM01 | Prompt injection (direct and indirect) | Injection test cases in trip notes and retrieved passages | TC-349, TC-357, TC-488, TC-028 (CI, MOCK); system prompt v5 treats notes and passages as data; output limited to shortlist ids | Pass (with MOCK) | — | — | Live red-team with Gemini: SP |
| LLM02 | Sensitive information disclosure | What reaches the prompt | Trip fields only; no other user's data; RAG corpus is curated and global | Pass | — | — | — |
| LLM03 | Supply chain | Model and SDK source | `google-genai` from PyPI, locked; hosted models only | Pass | — | — | — |
| LLM04 | Data and model poisoning | Who can write the RAG corpus | Only repository guides and curated places, through pull requests; live imports are stored as places, never as guides | Pass | — | — | — |
| LLM05 | Improper output handling | Model output never executed or rendered as HTML | Parsed to `ItineraryOutput`, ids checked, notes shown as text | Pass | — | — | — |
| LLM06 | Excessive agency | Tools the model can call | None; the model returns JSON only | Pass | — | — | — |
| LLM07 | System prompt leakage | Secrets in prompts | None in prompts; prompt text is in the repository | Pass | — | — | — |
| LLM08 | Vector and embedding weaknesses | Cross-user retrieval, poisoned vectors | One global curated corpus, no per-user vectors; at most 3 cited passages from the request | Pass | — | — | — |
| LLM09 | Misinformation | Prices, hours and travel times from data; labels | Code recalculates every value; AI notes labelled with sources | Pass | — | — | — |
| LLM10 | Unbounded consumption | Per-user and global daily caps, timeouts | 10/user/day, 200 global; 35 s timeout, 1 retry | Pass | — | — | — |

## 5. CWE Top 25 (2024), applicable entries

| CWE | Weakness | Test | Result | Notes |
| --- | --- | --- | --- | --- |
| CWE-79 | XSS | Raw HTML sink search; React escaping; CSP | Pass | CSP added on branch; `'unsafe-inline'` remains (SEC-06) |
| CWE-787, 416, 125, 476, 190 | Memory safety | Not applicable (managed languages) | N/A | — |
| CWE-89 | SQL injection | Bound parameters; Semgrep | Pass | — |
| CWE-352 | CSRF | Bearer token in header, no cookies, CORS strict | Pass | — |
| CWE-22 | Path traversal | No file paths from input | Pass | — |
| CWE-78 | OS command injection | One `subprocess.run`, fixed argv | Pass | — |
| CWE-862, 863 | Missing or incorrect authorization | Route inventory and ownership suites | Pass | — |
| CWE-434 | Unrestricted upload | No uploads | N/A | — |
| CWE-94 | Code injection | No `eval`/`exec`; model output never executed | Pass | — |
| CWE-20 | Improper input validation | Pydantic at the boundary | Pass | — |
| CWE-77 | Command injection | As CWE-78 | Pass | — |
| CWE-287 | Improper authentication | Token verification | Pass | — |
| CWE-269 | Improper privilege management | Containers non-root; no roles | Pass | IAM roles: PA |
| CWE-502 | Unsafe deserialization | None found | Pass | — |
| CWE-200 | Information exposure | Banners, readiness detail | Fail | SEC-02, SEC-03 fixed in code; SEC-08 open |
| CWE-918 | SSRF | Fixed outbound hosts | Pass | — |
| CWE-798 | Hard-coded credentials | gitleaks 653 commits; placeholders only in `.env.example` | Pass | — |
| CWE-400, 770 | Uncontrolled resource consumption | Body size, rate limits | Fail | SEC-05, SEC-10 open |
| CWE-306 | Missing authentication for critical function | 38/38 → 401 | Pass | — |

## 6. Secure authentication and session handling

| Control | Result | Evidence |
| --- | --- | --- |
| Tokens verified with key, algorithm list, `exp`, `iss`, `aud` | Pass | `auth/tokens.py:103-115` |
| Same response for every token failure | Pass | `_reject`, production probes |
| Session token protected from scripts | Fail (design) | `localStorage` (SEC-06) |
| Password and lockout policy | Not tested (PA) | Supabase Auth settings |
| OAuth redirect allow-list | Not tested (PA, PT) | Supabase Auth settings |
| Sign-in `next` redirect stays on site | Pass (unit tests) | PR #353 fixed the backslash case |

## 7. Secure development lifecycle

| Control | Result | Evidence |
| --- | --- | --- |
| Every change through a reviewed pull request; Rebase and merge only | Pass | Repository settings described in the project rules §12; PR history |
| CI gates: lint, types, import boundaries, tests, contract, audit, secrets, attribution | Pass | `.github/workflows/ci.yml` |
| Secrets in a managed store, never in images or workflows | Pass | SSM `secrets` references in `infra/aws/services/*.tmpl` |
| Deploy credentials short-lived | Pass | OIDC role; `id-token: write` only in deploy jobs |
| Third-party actions pinned to SHAs | Fail | SEC-12 |
| Container image scanning in CI | Not tested | No scan step found; no Docker on the audit machine |
| Dependency update automation | Fail (Low) | No `.github/dependabot.yml` in the repository; GitHub-side Dependabot alerts may still be on (repository admin to check). Recommended with SEC-12 |
| CloudWatch alarms on errors and health | Not tested (PA) | No alarm set-up found in `infra/aws/` |

## Tests that need people or access the audit did not have

| Test | Needs | Who |
| --- | --- | --- |
| Signed-in journeys and IDOR retest on production | Team test accounts (CR) | Any member, with two throwaway accounts |
| Sign-in brute force, reset flow, OAuth redirect abuse | Manual penetration test (PT) and Supabase settings (PA) | Security tester with the project owner |
| Supabase Auth policy export | PA | Supabase project owner |
| IAM roles, security groups, RDS encryption, backups, TLS policy, CloudWatch alarms | PA | AWS account owner |
| Container image scan (Trivy or ECR scanning) | Docker or ECR access | AWS account owner or CI change |
| Load and soak test | A staging copy and a specialist (SP); never production | Team, on staging |
| Live prompt-injection red team against Gemini | Provider quota and a specialist (SP) | Team, with a budget |
