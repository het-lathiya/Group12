# RUN-143 · ai-key-rotation part

- Owner: Manal (Manal Patel)
- Status: PR_OPEN candidate on `feat/ai-key-rotation`
- Base commit: af77e8f (on `main`)
- Traces to: IMD-222 (Gemini fallback model), IMD-223 (Groq second provider), IMP-401 (circuit breaker)

## What changed

`GEMINI_API_KEY` and `GROQ_API_KEY` may each hold several comma-separated keys. No variable name changed.

- `apps/api/app/ai/factory.py`: one adapter and one circuit breaker per key. `get_provider` still gives the first key (start-up, health, RAG indexing). `next_provider` and `get_groq_provider` give each generation the next key in turn and skip a key whose breaker is open (quota: 15 min, auth: until restart). When all keys are open, the existing open-breaker path runs. The log shows `GEMINI key 2 of 3` and never the key.
- `apps/api/app/generation/pipeline.py`: `run` takes the next key once, so one itinerary's embedding and generation calls use the same key.
- `apps/api/tests/unit/ai/test_key_rotation.py`: rotation order, open-breaker skip, single key unchanged, Groq rotation with Gemini embeddings on the first key.
- `.env.example`: the format, and the note that free-tier limits are per Google Cloud project.

Deploying it: the AWS account owner stores the comma-separated list in the existing SSM parameters `GEMINI_API_KEY` and `GROQ_API_KEY`. No workflow or task-definition change is needed.

## Commands

- `pytest tests/unit` (WSL, Python 3.14): `8 failed, 2150 passed`. The 8 failures are `tests/unit/core/test_groq_deploy.py`, which needs `jq` (not installed in that shell; CI has it). `pytest tests/unit/ai/test_key_rotation.py`: `4 passed`.
- `ruff check app tests`: `All checks passed!`; `ruff format --check`: `282 files already formatted`
- `mypy app tests/unit/ai/test_key_rotation.py`: `Success: no issues found in 143 source files`
- `lint-imports --config .importlinter`: `Contracts: 8 kept, 0 broken.`

## Live local check

PostgreSQL 18 + pgvector in WSL (not 16, the only version Ubuntu 26.04 packages), auth stub, migrations at `0010`, seed `sampleton` + `ahmedabad`. API with `AI_PROVIDER=GEMINI` (`gemini-3.5-flash-lite`), 3 Gemini keys and 1 Groq key; a locally signed HS256 test token. No RAG index was built, so retrieval was `lexical_fallback`.

Four new 2-day Ahmedabad trips, one generation each:

| Trip | Key (log) | Outcome | Tokens in / out | Latency |
| --- | --- | --- | --- | --- |
| 1 | GEMINI key 1 of 3 | `model_repaired`, 2 days, 8 items | 4,467 / 1,079 | 5.7 s |
| 2 | GEMINI key 2 of 3 | `fallback_rule_based`: the model's output failed the schema twice (`schema_violation`); the key answered both calls | 9,058 / 2,777 | 8.8 s |
| 3 | GEMINI key 3 of 3 | `model_repaired`, 2 days, 10 items | 4,509 / 1,196 | 5.0 s |
| 4 | GEMINI key 1 of 3 | `model_repaired`, 2 days, 10 items | 4,509 / 1,171 | 7.6 s |

Groq key: one direct `generate_itinerary` call through `get_groq_provider` returned 2 days from `openai/gpt-oss-20b`.

## Acceptance

- Each generation uses the next key: verified (log lines above, unit test).
- A key with an open breaker is skipped: verified by unit test, not observed live (no key hit its quota).
- One key behaves as before: verified by unit test and the existing factory and pipeline tests.
- Keys never logged: verified (log shows the index only).

## Open issues

- Rotation helps only if the keys belong to different Google Cloud projects; keys of one project share its limits.
- `/health/ready` reports the first key only.
- A key that gets a 429 mid-generation is not swapped for another key in that generation; the existing chain (Gemini fallback model, then Groq, then rule-based) handles it, and quota opens that key's breaker for later generations.

## Proposed decisions

- Record comma-separated keys in `GEMINI_API_KEY` and `GROQ_API_KEY` in the decision register.

## Blockers

none
