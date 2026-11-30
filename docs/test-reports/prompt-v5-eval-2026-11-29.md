# RUN-111 — prompt v5 guide citation evaluation, 29 November 2026 (IMD-224)

Owner: Manya Rana. Evaluated commit: `f443303514d59e9594dff544bff70b4f69840a46`. **FAIL.**
The live gate is not met; v5 is not activated and the default stays v2.

## Candidate and baseline

`itinerary_generate/v5` copies active v2 exactly and appends one short system instruction block:
cite supplied guide passage IDs that support each item's description in existing `source_ids`,
never invent IDs, and omit citations when no passage is relevant. User and repair templates,
published v2 hashes, gr-2/io-2 schemas and API contracts are unchanged. Registry coverage includes
v5 loading, the unchanged v2 prefix and templates, pinned published hashes, and unknown versions.

Live baseline: [RUN-107](live-local-2026-11-28b.md), v2, 3/3 usable, no guide citations,
and one validator warning on each plan. The candidate limit is therefore **2 warnings per plan**.
RUN-107 planned three days each in Jaipur, Pushkar and Kyoto; these candidate trips follow the
operator's requested city/day combinations, rather than claiming identical input trips.

## MOCK regression

| Dataset | v2 record | v5 record | v2 valid / usable | v5 valid / usable | Result |
| --- | --- | --- | --- | --- | --- |
| trips/v1 | `20261116T042221Z-mock` (latest recorded v2) | `run111-trips-v1-v5` | 45/45 / 45/45 | 45/45 / 45/45 | equal |
| trips/live-v1 | `run111-trips-live-v1-v2` | `run111-trips-live-v1-v5` | 24/24 / 24/24 | 24/24 / 24/24 | equal |
| retrieval/v1 | `run111-retrieval-v1-v2` | `run111-retrieval-v1-v5` | citation validity 1.0 | citation validity 1.0 | equal |

The existing live-v1 MOCK record used v1, so a paired v2 baseline was recorded explicitly.
All three generation-suite records have zero failures, all place IDs valid, no duplicate places,
and three repeats per case. The records name their actual prompt version, schemas and file hashes.
MOCK does not read prompt wording; it verifies the request path and deterministic scoring only.

Both retrieval runs: 12/12 vector queries; recall@6 **0.7083**, place hit rate vector **0.6667**,
lexical **0.7083**, citation validity **1.0**, grounding **0.6392**, 47 saved citation references.
These also equal the latest published v2 retrieval report, `20261128T183001Z-retrieval-mock`.
The retrieval suite does not define schema-valid/usable plan counts; its citation validity and
retrieval metrics are reported without relabelling them as those generation-suite metrics.

Result lines:

```text
evaluation 20261129T055846Z-mock: 45 attempts, written to ../../eval/results/run111-trips-v1-v5
evaluation 20261129T055847Z-mock: 24 attempts, written to ../../eval/results/run111-trips-live-v1-v2
evaluation 20261129T055848Z-mock: 24 attempts, written to ../../eval/results/run111-trips-live-v1-v5
evaluation 20261129T060020Z-retrieval-mock: 12 queries, written to eval/results/run111-retrieval-v1-v2
evaluation 20261129T060021Z-retrieval-mock: 12 queries, written to eval/results/run111-retrieval-v1-v5
```

Generation commands: `make eval PROVIDER=MOCK DATASET=<dataset> ARGS='--prompt-version <v2|v5> --out ../../eval/results/<record>'`.
The retrieval CLI rejects `--prompt-version`; an operator script invoked the unchanged
`main_retrieval` with `GROUNDED_PROMPT=('itinerary_generate', version)` patched in memory for
that process only, for v2 then v5. Each record pins the actual version and hashes. No harness,
dataset, provider or metric code was modified.

## Live setup and imports

Compose `db` with a blank tmpfs, auth stub and Alembic **0009 (head)**; real local Supabase Auth
signup/JWT verification; API `AI_PROVIDER=GEMINI`, `LIVE_DATA_PROVIDER=LIVE`, any-city ON.
`/health/ready` returned 200. No web server was needed. MOCK corpus data was cleared by
restarting the throwaway compose DB before live imports, so no fixture chunk used live quota.

V5 was selected only in the local API process environment. Embeddings used
`gemini-embedding-001`, which succeeded in today's N4 diagnosis; that diagnosis had already
found `gemini-embedding-2` at its daily quota. No additional probe of the exhausted model was
made. Each city was indexed once and had to be fully embedded before any generation. Jaipur's
index was intended for reuse across its two trips, but the embedding pause prevented completion.
The worker reported `provider_rate_limited` at 06:10:41 UTC and paused until 30 November
00:00 UTC, leaving 66 Jaipur chunks queued. This error does not establish daily quota exhaustion;
the operator stopped the driver without resetting the pause, switching models or making a new
embedding probe. The interrupted driver's cleanup block signed out/deleted the account and
stopped the API. No plan was generated even for fully embedded Pushkar, because the batch waited
for both city indexes first. The three-plan quality gate therefore remains unverified.
The RUN-107 baseline used `gemini-embedding-2`; the different candidate retrieval model also
limits any causal comparison of prompt wording.
Generation retries, model fallback and optional Groq were disabled locally, with a hard limit
of three vendor generation calls including any repair call; published settings were unchanged.

The first Pushkar import used `https://overpass.private.coffee/api/interpreter` and failed with `timeout` before any places or embeddings were stored (2026-11-29T06:02:30.786474+00:00–2026-11-29T06:04:09.773987+00:00). It used 0 generation calls. Its account was globally signed out (204) and deleted (200); the API stopped. The failed import was retried through the configured Overpass endpoint, without changing provider code. This import failure is retained in the machine record; no model attempt was discarded.

Overpass for the final import attempt: `https://overpass-api.de/api/interpreter`.
Live evaluation: 2026-11-29T06:05:06.163709+00:00–2026-11-29T06:13:09.702637+00:00 UTC.

| City | Import status | Places found / usable | Guide chunks embedded / total | Place chunks embedded / total | Import and embedding wait (s) |
| --- | --- | ---: | ---: | ---: | ---: |
| Pushkar | completed | 88 / 87 | 31/31 | 87/87 | 125.34 |
| Jaipur | completed | 781 / 300 | 54/54 | 234/300 | — |

## Live results

The requested trip frame was 14 December 2026, one adult, default preferences and budget
INR 10,000 per trip day. The account acknowledged the notice. The driver completed API-76 →
API-77 → API-78 → database chunk counts, then stopped before API-07 because the full-embedding
prerequisite was unmet. API-14 → API-22 → API-23 → API-24 were not reached; no trip or plan was
created. A missing live measurement is reported as not run, rather than as a rejected model answer.

| Plan | Valid io | Usable | Warnings | Guide citations | Place citations | All IDs in prompt | Latency (ms) | model_id |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |
| Pushkar, 2 days | not run | not run | — | — | — | not assessed | — | — |
| Jaipur, 3 days | not run | not run | — | — | — | not assessed | — | — |
| Jaipur, 2 days | not run | not run | — | — | — | not assessed | — | — |

Stopped reason: embedding worker reported `provider_rate_limited` and paused re-embedding until
30 November 00:00 UTC; Jaipur has 66 queued chunks. Operator stopped without retry and before
any generation.

Valid io means each raw model response validates against existing `GroundedItineraryOutput`
(io-2). Usable means a saved model/model-repaired plan has at least one item and none of the
blocking `UNKNOWN_PLACE`, `OUTSIDE_TRIP_DATES`, `OVERLAP`, `CLOSED_ON_DAY` findings.
Warnings come from API-23 `validation_summary.warnings`. Guide/place counts are API-24 source
references per item. Every raw citation ID is checked against the IDs in the actual rendered
prompt, before output validation can discard it. A temporary operator wrapper observes the
existing vendor-call boundary without changing requests or responses; only counts, types and
IDs are retained, never prompt bodies, model text, tokens or account credentials.

## Gate and cleanup

| Requirement | Observed | Result |
| --- | --- | --- |
| 3/3 valid io and usable | 0/3 verified valid, 0/3 verified usable (0/3 evaluated) | not demonstrated |
| At least 2/3 plans have a guide citation | 0/3 demonstrated (0/3 evaluated) | not demonstrated |
| No invented IDs | 0 across 0 evaluated plans | not demonstrated |
| Warnings at most baseline + 1 per plan | not assessed, limit 2 | not demonstrated |

**FAIL** — do not activate v5; v2 stays active.
Total vendor generation calls: **0/3**. No model generation
attempt was re-run or excluded. The machine record is
`eval/results/run111-live-v5/run.json`; MOCK records and score files are under `eval/results/run111-*`.
The evaluation worktree and local MOCK raw outputs are retained for re-checking until merge.

Final throwaway account globally signed out (204)
and deleted (200); credentials existed only in memory.
API stopped: yes. Compose DB and local Supabase are stopped
before push, and private stack-status/start output is deleted.

Verification: `pytest tests/unit/ai tests/unit/generation tests/unit/validation tests/unit/evaluation tests/contract -m 'not live' -q`
→ **966 passed, 2 deselected**, one dependency deprecation warning. Ruff check and format passed;
mypy: 140 source files, no issues; `make imports`: 8 kept / 0 broken;
`make openapi-check`: contracts and web types unchanged. Attribution checked before push.

## RUN-111b live gate, 30 November 2026 (Pushkar only)

Owner: Manya Rana. Evaluated commit: `44ea00b188e9611b7e4f718b40a998fac60559c2` (main; v5 present,
not yet active). **PASS.** The machine record is `eval/results/run111b-live-v5/run.json`.

Setup: blank compose `db` with the auth stub at Alembic **0009 (head)**; local Supabase Auth for a
throwaway account; API `AI_PROVIDER=GEMINI`, `LIVE_DATA_PROVIDER=LIVE`, any-city ON, and
`PROMPT_TEMPLATE_VERSION=v5` only in the local API process environment. Embeddings
`gemini-embedding-001`, as in RUN-111. `GEMINI_MAX_RETRIES=0`; Groq was switched off for the gate
by the operator wrapper, so every plan is a Gemini answer. Vendor generation cap 6; 3 calls used,
no repair call. Overpass: `https://overpass-api.de/api/interpreter`.

Pushkar import: completed, 88 places found / 87 usable; guide chunks **31/31** and place chunks
**87/87** embedded (118/118) after 127.34 s. No embedding rate limit or quota error.

Trip frame: from 14 December 2026, one adult, INR 10,000 per trip day, default preferences except
pace (`relaxed`, `busy` for packed, `balanced` for moderate).

| Plan | Valid io | Usable | Warnings | Guide citations | Place citations | All IDs in prompt | Latency (ms) | model_id |
| --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |
| Pushkar, 2 days relaxed | yes | yes | 1 | 2 | 6 | yes | 8201 | gemini-3.5-flash-lite |
| Pushkar, 2 days packed | yes | yes | 1 | 1 | 5 | yes | 8256 | gemini-3.5-flash-lite |
| Pushkar, 3 days moderate | yes | yes | 1 | 2 | 6 | yes | 6786 | gemini-3.5-flash-lite |

All three outcomes are `model` (no repair, no fallback), retrieval mode `vector`, 12 passages in
each prompt. Each plan's one warning is `COST_INCOMPLETE`; `HOURS_UNVERIFIED` is info.
Latency is the generation's `latency_ms`; Gemini call time was 3286–3964 ms.

| Requirement | Observed | Result |
| --- | --- | --- |
| 3/3 valid io and usable | 3/3 valid, 3/3 usable | met |
| At least 2/3 plans have a guide citation | 3/3 | met |
| No invented IDs | 0 across 3 plans | met |
| Warnings at most baseline + 1 per plan (limit 2) | 1, 1, 1 | met |

**PASS** — v5 may be activated (IMD-224). The causal limits stated for RUN-111 still apply: the
baseline RUN-107 used `gemini-embedding-2` and different trips, and this gate covers one city.
Cleanup: account globally signed out (204) and deleted (200); credentials existed only in memory;
API stopped.
