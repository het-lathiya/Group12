# Groq chat-completion format fixtures (IMD-223, IMP-512)

The original recordings below are synthetic examples of the documented HTTP shape.
The two `live_*_2026_11_30.json` files are sanitised captures from RUN-117B using the existing
SAMPLE trip/place fixture and synthetic passages. The first response was already valid; the
second returned HTTP 400 with malformed JSON in `failed_generation`. It was captured before
the final wire-reference inlining, which is verified offline only. The valid response's
provider ID is aliased; reasoning, vendor traces and rate-limit headers are omitted.
No real user IDs, key or personal data appear.
The contract suite replays all responses through `httpx.MockTransport`; timeouts use a
transport exception. The valid capture is checked by the existing offline evaluation. The
recovery test combines both real captures with a **scripted** 429; it is not a live recovery.

| File | Contract |
| --- | --- |
| `ok.json` | io-1 candidate, actual model and reported token usage |
| `malformed.json` | `ProviderInvalidOutput(malformed_json)` |
| `rate_limited_429.json` | `ProviderRateLimited`, `retry-after` respected |
| `unavailable_503.json` | `ProviderUnavailable` |
| `quota_402.json` | `ProviderQuotaExhausted` (all Groq 429 responses remain rate limits) |
| `permission_denied_403.json` | `ProviderAuthError` |
| `model_not_found_404.json` | `ProviderBadRequest` |
| `live_io2_2026_11_30.json` | Actual SAMPLE io-2 completion, two days/six raw items; existing duplicate filtering retains three, with valid references and offline usability |
| `live_invalid_json_2026_11_30.json` | Actual HTTP 400 `json_validate_failed`; second day lacks its opening object delimiter, JSON error at offset 557 |

Wire documentation: [chat completions](https://console.groq.com/docs/api-reference),
[structured outputs](https://console.groq.com/docs/structured-outputs),
[rate-limit headers](https://console.groq.com/docs/rate-limits); read 2026-11-28.
