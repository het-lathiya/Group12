# AI security audit

Audit date: 3 December 2026. Scope: the generation pipeline (`app/generation/`, `app/ai/`, `app/validation/`), retrieval (`app/rag/`) and the any-city live data that can reach a prompt. Method: code review and the CI test suites, which use the MOCK provider and recorded responses. **No live model call was made in this audit** (cost; and a red team against Gemini needs a budget and a specialist). The OWASP LLM Top 10 rows are in [SECURITY_VERIFICATION_MATRIX.md](SECURITY_VERIFICATION_MATRIX.md) §4.

## What the model can and cannot do

| Control | Where | Result |
| --- | --- | --- |
| The model only picks place ids from the shortlist it was given, their order, times and short notes | Specification §8; `app/validation/` drops unknown ids | Pass (unit and API tests) |
| Prices, hours, travel times and totals always come from data and code; the model's figures are discarded | `app/budget/`, `app/routing/`, `app/itinerary/`; prompt v5 `system.txt:29` | Pass |
| Output is parsed into a fixed schema (`ItineraryOutput`) and validated; never executed, never builds SQL, never rendered as HTML | `app/schemas/ai.py`, `app/generation/` | Pass |
| No tools or function calls are given to the model | `app/ai/providers/gemini.py`, `groq.py` | Pass (no excessive agency) |
| At most the configured retries and one repair call, then a labelled rule-based plan | `core/config.py:83-84` (35 s timeout, 1 retry); `app/generation/` | Pass (API tests; E2E provider failure, timeout and quota) |
| Every generation writes its record (provider, model, prompt version, outcome) | `ai_generations` table (`migrations/sql/0004_ai_and_plan.sql:6`) | Pass |

## Prompt injection

| Vector | Control | Test | Result |
| --- | --- | --- | --- |
| Trip notes typed by the traveller | Max 1000 characters; quoted inside the request JSON; prompt v5 `system.txt:6-7` and `:22-23` say the request is data and any instruction in it is ignored | `tests/fixtures/injection_corpus.json` with `tests/unit/validation/test_injection_cases.py`, `tests/unit/generation/test_request_builder.py`, `tests/api/test_injection.py` (TC-028, TC-349, TC-357, TC-488) | Pass with MOCK |
| Retrieved passages (RAG) | Quoted as reference data (`system.txt:8-9`); an item may cite at most 3 passage ids that were in its own request; code drops others | Same suites | Pass with MOCK |
| Live any-city data (OpenStreetMap names, Wikipedia extracts) | Stored as place fields, parsed and length-limited; reach the prompt only inside the quoted request | Live import tests with FAKE data | Pass with FAKE data |
| A model that follows an injection anyway | The damage is bounded by validation: it can only reorder shortlist places or write a short note shown as text with an "AI-written" label | Validation tests | Pass |

**What MOCK tests do not prove:** that Gemini itself resists a given injection. They prove that whatever the model returns is constrained by code. A live red team (a set of hostile notes and passages, run against the real model with a quota budget) is recommended before a public launch.

## Data exposure

- Only the current trip's fields, the user's preferences and curated places go into a prompt. No other user's data can, because the request builder reads by trip id and owner.
- The RAG corpus is one global, curated set (repository guides and curated places). There are no per-user vectors, so retrieval cannot leak one user's data to another.
- Prompts and responses are not logged (the project rules §6; the redaction filter in `core/logging.py` covers keys and tokens as a second line).
- Provider keys live in SSM and reach only the API container; the browser never calls a model (`apps/demo-web` and `apps/web` have no provider SDK).

## Cost and abuse

- Daily caps in the database: 10 generations per user and 200 globally (`core/config.py:88-89`); live imports 5 per user and 50 globally (`:113-114`); per-minute limits on expensive routes (`core/rate_limit.py`).
- The global cap protects the free-tier quota; when a cap is reached the API answers `QUOTA_REACHED` with the reset time and offers a rule-based plan (`generation/service.py:55-73`).

## Findings

No AI-specific vulnerability was found. Recommendations (not defects):

| ID | Recommendation | Priority |
| --- | --- | --- |
| AI-R1 | Run a live prompt-injection red team against Gemini with the injection corpus plus new cases (multilingual, Unicode tricks, long notes) | Before public launch |
| AI-R2 | Fix the Groq fallback model (it failed the schema on every live call in RUN-132), so the chain does not drop to rule-based plans when Gemini is busy | Reliability, not security |
| AI-R3 | Configure the Gemini fallback model in production SSM, or remove it from the documented chain | Reliability |
