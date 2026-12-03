# RUN-143 · ai-key-rotation part

- Owner: Manal (Manal Patel)
- Status: PR_OPEN candidate on `feat/ai-key-rotation`
- Base commit: af77e8f (on `main`)
- Traces to: IMD-222 (Gemini fallback model), IMD-223 (Groq second provider), IMP-401 (circuit breaker)

## What changed

`GEMINI_API_KEY` and `GROQ_API_KEY` may each hold several comma-separated keys. No variable name changed.

- `apps/api/app/ai/factory.py`: one adapter and one circuit breaker per key. `get_provider` still gives the first key (start-up, health, RAG indexing). `next_provider` and `get_groq_provider` give each generation the next key in turn and skip a key whose breaker is open (quota: 15 min, auth: until restart). When all keys are open, the existing open-breaker path runs. The log shows `GEMINI key 2 of 3` and never the key.
- `apps/api/app/generation/pipeline.py`: `run` takes the next key once, so one itinerary's embedding and generation calls use the same key. After a key error (429 rate limit, quota, or a refused or invalid key), `try_other_keys` tries each other working key once inside the shared 70 s allowance; a key that answers is used for validation and the repair too. A service error (timeout, 5xx) skips the other keys, because they share the service, and goes to Groq as before. If every key fails, the last error takes the existing path: Groq, then the labelled rule-based plan.
- `apps/api/app/ai/providers/gemini.py`: Gemini answers a wrong or revoked key with HTTP 400 and reason `API_KEY_INVALID` (seen live); that is now an auth error, so it switches keys instead of failing as a bad request.
- `apps/api/tests/unit/generation/test_key_switch.py`: key error answered by the next key, all keys out of quota then Groq, outage skips the keys, single key unchanged.
- `apps/api/tests/unit/ai/test_key_rotation.py`: rotation order, open-breaker skip, single key unchanged, Groq rotation with Gemini embeddings on the first key.
- `.env.example`: the format, and the note that free-tier limits are per Google Cloud project.
- `docs/secrets.md`: the comma-separated format; the team agreed to key rotation, which replaces the Groq row's earlier "never rotate keys" rule.

Deploying it: the AWS account owner stores the comma-separated list in the existing SSM parameters `GEMINI_API_KEY` and `GROQ_API_KEY`. No workflow or task-definition change is needed.

## Commands

- `pytest tests/unit` (WSL, Python 3.14, with `jq`): `2166 passed, 1 warning`
- `ruff check app tests`: `All checks passed!`; `ruff format --check`: `282 files already formatted`
- `mypy app`: `Success: no issues found in 142 source files`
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

In-generation switch: with a fake key placed first in the list, the first generation got `GEMINI key 1 of 4`, logged `provider error config_error`, switched to the next key and completed `model_repaired` (2 days, 8 items). The next generation skipped the fake key (its breaker was open) and used key 2. The real key list was restored afterwards.

Groq key: one direct `generate_itinerary` call through `get_groq_provider` returned 2 days from `openai/gpt-oss-20b`.

## Acceptance

- Each generation uses the next key: verified (log lines above, unit test).
- A key with an open breaker is skipped: verified by unit test and live (the fake key, after its auth error).
- A key error switches to the next key inside the same generation: verified by `test_key_switch.py` and live (fake key first).
- A service outage does not switch keys and still reaches Groq: verified by `test_key_switch.py`.
- One key behaves as before: verified by unit test and the existing factory and pipeline tests.
- Keys never logged: verified (log shows the index only).

## Open issues

- Rotation helps only if the keys belong to different Google Cloud projects; keys of one project share its limits.
- `/health/ready` reports the first key only.
- Groq keys rotate per generation, but a failing Groq key is not swapped for the next Groq key inside one generation (Groq is already the last provider before the rule-based plan).
- Model output that fails validation twice (2 of 6 live generations) is a separate prompt and model issue; another key cannot fix it.

## Proposed decisions

- Record key rotation (agreed by the team) and the comma-separated `GEMINI_API_KEY` and `GROQ_API_KEY` in the decision register.

## Blockers

none
