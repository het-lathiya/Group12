# IMD-223 · Groq contract tests and prompt compatibility

- Run: RUN-108 · Owner: Manya Rana · Points: 0
- Status: implemented for the combined `feat/groq-provider` pull request
- Base commit: `8e7dd4fb6471cf3e7108e2d3e7410b448e4c78ca`
- Traces: IMP-512, IMD-223, FR-040–FR-046, NFR-043; TC-001, TC-005–TC-008, TC-156–TC-158, TC-162

## Changes

- `apps/api/tests/contract/conftest.py`: `groq_recorded` joins the same parameterized adapter suite
  as `gemini_recorded`, MOCK and the double. Success and seven shared errors pass through the real
  Groq adapter over recorded HTTP answers or a transport timeout, with fake time and no sockets.
- `apps/api/tests/contract/test_provider_contract.py`: GROQ is a recognized name, and the generation
  import-isolation check includes the Groq adapter.
- `apps/api/tests/fixtures/provider_recordings/groq/`: seven synthetic format recordings and README.
  These are not live account captures; they hold no key, prompt body or personal data.
- `apps/api/tests/contract/test_groq_prompt_compatibility.py`: v1–v4 use exactly the registry's
  existing system/user content and original output model. Strict conversion requires every property,
  closes objects and removes defaults without altering the canonical schema; numeric, length,
  count and HH:MM constraints remain. Nullable optional summary stays nullable. Best-effort and
  JSON object response modes are covered too.
- `docs/guides/adding-a-provider.md`: describes the new registry entry and compatibility coverage.
- `eval/results/run-108-mock/run.json`: actual MOCK evaluation manifest from this working tree,
  based on the base commit above; trips/v1 and prompt v1, 15/15 schema-valid, usable, valid place IDs
  and no duplicates, no provider failures. No published prompt or AI schema changed.

## Commands and evidence

| Command | Result line |
| --- | --- |
| Combined targeted pytest command in Nidhi's part record, including `tests/contract -m 'not live'` | `1062 passed, 2 deselected, 1 warning in 84.26s (0:01:24)` |
| `make eval PROVIDER=MOCK DATASET=trips/v1 ARGS='--repeats 1 --out /tmp/group12-r108-mock-eval'` | `evaluation 20261128T162029Z-mock: 15 attempts, written to /tmp/group12-r108-mock-eval` |
| `make imports` | `Contracts: 8 kept, 0 broken.` |
| `make openapi-check` | `openapi-check: contracts/, apps/web/lib/api/schema.d.ts and apps/web/lib/api/any-city-schema.d.ts are up to date` |

## Live probe

**not verified: no key**. Reading settings checked only whether `GROQ_API_KEY` was non-empty;
the result was `GROQ_API_KEY: absent`. No live call was made. HTTP status: not observed;
valid io-1: not verified; latency: not measured. No extra account or key was used.

Acceptance: shared result/error contract, unchanged prompts/io-1/io-2, and the MOCK evaluation are
verified by the tests above. Live compatibility remains unverified. Full checks/E2E deferred to CI
under operator fast mode. Blockers: none. Proposed decisions: none.

## Live verification (RUN-111b, 30 November 2026)

One Groq generation for Pushkar (2 days, balanced pace, prompt v5) on the local stack, same API
set-up and data as the IMD-224 gate (`docs/test-reports/prompt-v5-eval-2026-11-29.md`).
No MOCK switch fails Gemini alone (MOCK scenarios apply only to `AI_PROVIDER=MOCK`, which never
reaches Groq), so an operator wrapper outside the repository made each Gemini generation vendor
call raise `ProviderUnavailable` without sending it; embeddings were untouched. No repository code
changed. The local environment sets no `GEMINI_FALLBACK_MODEL_ID`, so only the primary was
attempted (one injected failure) before the existing chain called Groq. The key is not recorded.

| Item | Observed |
| --- | --- |
| Provider GROQ used | yes (`provider: GROQ` on the generation record) |
| model_id | `openai/gpt-oss-20b` |
| Valid io | no: first call `ProviderInvalidOutput`, logged as `schema_violation` (3076 ms) |
| Repair call | one, also on Groq: `ProviderRateLimited` (429) after 129 ms |
| Usable | no model plan; outcome `fallback_rule_based`, fallback reason `invalid_output`, 8 items |
| Latency | 8838 ms (generation `latency_ms`) |
| Citations | 0 guide, 0 place (rule-based plan); no invented IDs observed |
| Label shown | "Built by rules because the AI service was unavailable or its answer failed checks" |

Result: the chain Gemini unavailable → Groq → one repair → labelled rule-based plan works live.
Groq's answer did not pass io-2 validation for this request. Machine record:
`eval/results/run111b-live-v5/run.json` (`groq_probe`).

## RUN-117B — strict wire and repair follow-up, 30 November 2026

- Owner: Nidhi Chauhan. Base: `70e88ba`. Branch: `fix/groq-schema`. **0 points.**
- Production changes are confined to `apps/api/app/ai/providers/groq.py`; io-1, io-2,
  versioned prompts, API contracts, provider order and the pipeline's one-repair count are unchanged.

### Captured failure and limits of the diagnosis

Exactly **two direct live adapter calls** used `openai/gpt-oss-20b`, prompt v5 and the same
synthetic two-day `fixtures.ai` trip/three-place shortlist with two SAMPLE context passages.
Each call disabled normal transport retries and made one HTTP request. No Docker, database,
Gemini generation or embedding call was used. Raw responses and the driver are private files
outside the repository; committed recordings contain only fixture data and sanitised responses.

| Probe | UTC time | HTTP / valid io-2 / usable | Latency | Observation |
| --- | --- | --- | --- | --- |
| Before changes | 2026-11-30 09:21:30 | 200 / yes / yes | 2,440 ms adapter; 2,562 ms driver wall | Six raw items; existing duplicate filtering retained three items across two days. Offline evaluation marks the recorded plan usable, with three duplicates reported. This call did not reproduce RUN-111b. |
| Authorised post-change probe, before final wire inlining | 2026-11-30 09:44:10 | 400 / no / no | 2,627 ms driver wall; no ProviderResult latency | `json_validate_failed`, mapped to `ProviderInvalidOutput(schema_violation)`. Groq supplied malformed text in `error.failed_generation`. No additional live call or live repair was made. |

**Observed cause of this reproduced failure:** the generated JSON omitted the opening object
delimiter for the second day (intended location `$.days[1]`). `json.loads` reports
**`Expecting ',' delimiter`, line 1, column 558, offset 557**. It is a JSON syntax failure,
not an identified Pydantic field violation: no io-2 validation can run on that text. The
RUN-111b record contains no raw response/field reason, so its exact cause cannot be equated
with this capture merely because both use `schema_violation`. The operator confirmed that
the original driver's logs are gone and no field path/reason was captured. Treat the original
failure as **intermittent / not reproduced**: the one authorised reproduction was valid.
The later HTTP 400 above is a separate capture. No further live calls are authorised or made.

### Adapter changes

- Inline non-recursive local definitions in the wire schema: each day/item array carries
  its closed object grammar directly. Preserve types, enums, nullable summary, numeric,
  string and array constraints; remove defaults/definition references only in the adapter.
  Literal `const` values become single-value enums. Canonical schemas are not modified.
  This is compatibility hardening; the captures do **not** establish that references are
  unsupported by Groq or caused the vendor's malformed JSON.
- Log value-free Pydantic diagnostics at warning level: every trusted field path plus error
  type, with unknown field names masked. Exceptions retain the first three safe diagnostics.
  Other invalid outputs log only the fixed failure kind. Logs contain no output values, prompt
  text, vendor text, validation context or exception traceback. This makes the next local
  validation failure diagnosable without retaining traveller content.
- Accept a single JSON document wrapped in a code fence or surrounding prose, and unwrap
  one extra top-level key when it encloses the plan. Pass the result through the unchanged
  io-1/io-2 validator. Numeric strings for numeric fields already coerce through that validator;
  no new coercion or schema relaxation is added. Reject malformed JSON, ambiguous multiple
  documents, nested wrappers, extra fields, invalid enums and invalid/out-of-range numbers.
  These are **synthetic test cases**, not established causes of RUN-111b.
- A repair may retry **one HTTP 429** when a finite, non-negative `retry-after` delay fits
  inside its existing 25-second allowance. Reuse the same repair body and reduce the next
  request timeout by time spent waiting. Missing/invalid/too-long headers, a second 429,
  and other repair errors still end through the existing failure/rule-based path. This is
  a transport retry within one model repair, not another pipeline repair or cap charge.

Official sources checked 30 November:
[Groq structured outputs](https://console.groq.com/docs/structured-outputs) documents strict
required fields, closed objects, nullable unions and enums, including GPT-OSS 20B support.
It does not publish numeric nesting/enum-size caps on that page; no other provider's limits
are assumed here. Our io-2 wire has three object levels and three slot-type enum values.
[Groq rate-limit headers](https://console.groq.com/docs/rate-limits) defines `retry-after`
in seconds on 429 responses. Final wire inlining, response normalisation, logging and repair
recovery are **not live-verified** after the two-call allowance was used; no successful
post-final-fix live result is claimed.

### Recorded tests and checks

- `live_io2_2026_11_30.json`: the actual pre-change success, synthetic request, aliased provider
  ID and usage. It is validated by the real adapter, reference checks and existing offline evaluation.
- `live_invalid_json_2026_11_30.json`: the actual HTTP 400 and unchanged failed-generation text.
  Recovery replay uses that capture, an explicitly **scripted** 429/2.5-second header and the
  real success capture. It proves one bounded repair can recover to valid io-2 offline;
  it does not claim that sequence happened live.
- The repair regressions first gave `2 failed, 8 passed, 30 deselected`; they failed because
  the old repair path made no retry. The missing-settings test now uses the existing
  `clean_settings_env` fixture so copied local credentials cannot satisfy its missing-key case.
- Synthetic unit responses cover fenced/prose JSON, one wrapper key and numeric strings,
  including combined deviations. Negative cases preserve all numeric bounds, required fields,
  enums and extra-field rejection. Captured logs verify all four simultaneous validation
  locations/types are present while private input, output, unknown names and credentials are
  absent; vendor failure text is not logged.

| Final check | Result |
| --- | --- |
| `pytest tests/unit/ai tests/unit/generation/test_provider_chain.py tests/contract -m 'not live' -q` | `570 passed, 2 deselected, 1 warning in 49.66s` |
| Updated recorded-response replay file | `3 passed`; both actual responses remain unchanged apart from documented sanitisation. |
| `ruff check .` / `ruff format --check .` (API) | `All checks passed!`; `285 files already formatted` |
| `mypy app` | `Success: no issues found in 140 source files` |
| `make imports` | `Contracts: 8 kept, 0 broken.` |
| `make openapi-check` | `contracts/, apps/web/lib/api/schema.d.ts and apps/web/lib/api/any-city-schema.d.ts are up to date` |

The warning is the existing Starlette/httpx TestClient deprecation. Normal input/output
validation, value limits, provider errors and one pipeline repair remain covered; no Docker
or database was used by these targeted checks. No contract, prompt, environment example or
dependency manifest changed. Commit attribution and PR checks are checked before hand-off.

**Live status:** original RUN-111b intermittent / not reproduced; one reproduction valid and
usable, 2,440 ms adapter / 2,562 ms wall. The later post-change probe separately returned
HTTP 400, invalid/unusable, 2,627 ms wall. Final hardening is offline-verified only; no further
live call was made after the operator's clarification. The original field reason remains
unrecorded, and no successful live fix is inferred from an offline replay.
