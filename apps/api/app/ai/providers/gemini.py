"""Gemini adapter (specification §8.4, FR-041; IMP-301). The only importer of google-genai.

Uses the Interactions API (OD-14; docs/decisions/gemini-setup.md): ``_call_vendor`` holds the only
vendor call, with store=false, the output's wire schema, the lowest thinking level the model accepts
and no sampling parameter. The SDK's own retries are switched off; ``_with_retries`` (IMP-401) makes
at most two attempts inside the 70 s allowance, retrying only timeouts, rate limits and outages,
each attempt bounded by the time left. Vendor error text is never read: it can echo the prompt
(NFR-024). The circuit breaker is recorded by the pipeline, once per generation; the adapter only
reads it for ``health_check``.

GEMINI_FALLBACK_MODEL_ID (IMD-222): when the retries end in a rate limit or an outage (429, 5xx),
one more call goes to that model in the same project, with the same request, schema and limits and
inside what is left of the allowance; never for a repair call. Its failure re-raises the first
error. The result names the model and the first failure, so the pipeline records both.

``embed_texts`` (Amendment A1 §6.5, IMP-312) uses the models API instead, through
``_call_embed_vendor``, with the same retries. It leaves ``_last_state`` and the breaker alone:
an embedding failure says nothing about generation (IMD-112). Texts and vectors are never logged.
"""

import asyncio
import json
import math
import random
import time
from collections.abc import Awaitable, Callable, Mapping, Sequence
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from typing import Any, Final, Literal, cast

import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

# The SDK exports its Interactions errors from no public module; the version is pinned for this.
from google.genai._gaos.lib.compat_errors import (
    APIConnectionError,
    APIError,
    APIStatusError,
    APITimeoutError,
)
from google.genai._gaos.types.interactions.interaction import Interaction
from pydantic import ValidationError

from app.ai.breaker import CircuitBreaker
from app.ai.errors import (
    ProviderAuthError,
    ProviderBadRequest,
    ProviderError,
    ProviderInvalidOutput,
    ProviderQuotaExhausted,
    ProviderRateLimited,
    ProviderTimeout,
    ProviderUnavailable,
)
from app.ai.limits import enforce_input_limit
from app.ai.prompts import registry
from app.ai.providers.base import check_embed_input, l2_normalised
from app.core.config import (
    GEMINI_EMBEDDING_MODELS,
    GEMINI_TIME_ALLOWANCE_S,
    REPAIR_TIME_ALLOWANCE_S,
    Settings,
)
from app.schemas.ai import (
    EMBEDDING_DIMENSIONS,
    OUTPUT_MODELS,
    EditOperations,
    EmbeddingPurpose,
    EmbeddingResult,
    GenerationRequest,
    HealthStatus,
    ItineraryOutput,
    ModelMetadata,
    ModificationRequest,
    ProviderResult,
    UsageMetadata,
)

ADAPTER_VERSION: Final = "gemini-interactions-1"
API_STYLE: Final = "interactions"
# The SDK makes one retry even with attempts=0 and retries only the status codes listed here, so
# one no server sends leaves a single attempt.
NO_SDK_RETRY_STATUS: Final = 599
# gemini-setup.md: the models with "minimal"; every listed text model accepts "low".
MINIMAL_THINKING_MODELS: Final = frozenset({"gemini-3.5-flash-lite", "gemini-3.6-flash"})
# The generation blocked codes of the API errors page, and the card's jailbreak.
BLOCKED_CODES: Final = frozenset(
    {
        "safety",
        "jailbreak",
        "recitation",
        "language",
        "prohibited_content",
        "spii",
        "blocklist",
        "content_blocked",
    }
)
TRUNCATED_STATUSES: Final = frozenset({"incomplete", "requires_continuation"})
# Numeric, length, count and format limits make Gemini refuse the schema as too many states for
# serving (gemini-setup.md, proposed D13). The wire states them in descriptions, as a hint only;
# Pydantic, check_output and recalculation enforce them.
DROPPED_SCHEMA_KEYS: Final = frozenset(
    {
        "$schema",
        "$id",
        "pattern",
        "minimum",
        "maximum",
        "exclusiveMinimum",
        "exclusiveMaximum",
        "minItems",
        "maxItems",
        "minLength",
        "maxLength",
        "format",
        "multipleOf",
    }
)
NAME_MAPS: Final = frozenset({"properties", "$defs"})
# The HHMM pattern of app/schemas/ai.py; any other pattern is quoted as it stands.
HHMM_PATTERN: Final = r"^([01]\d|2[0-3]):[0-5]\d$"
EMBEDDING_2: Final = GEMINI_EMBEDDING_MODELS[0]
EMBED_TASK_TYPES: Final[dict[EmbeddingPurpose, str]] = {
    "document": "RETRIEVAL_DOCUMENT",
    "query": "RETRIEVAL_QUERY",
}
RETRYABLE: Final = (ProviderTimeout, ProviderRateLimited, ProviderUnavailable)
BACKOFF_BASE_S: Final = 1.0
BACKOFF_JITTER: Final = 0.25
MAX_ATTEMPTS: Final = 2  # §8.14: whatever GEMINI_MAX_RETRIES says, no path makes a third attempt

Health = Literal["ok", "degraded", "down"]


def _count_sentence(low: int | None, high: int | None, noun: str) -> list[str]:
    if low is not None and high is not None:
        return [f"From {low} to {high} {noun}s."]
    if high is not None:
        return [f"At most {high} {noun}{'' if high == 1 else 's'}."]
    if low is not None:
        return [f"At least {low} {noun}{'' if low == 1 else 's'}."]
    return []


def _limit_sentences(node: dict[str, Any]) -> list[str]:
    """One plain sentence for each limit the wire schema removes from ``node``, in a fixed order."""
    sentences: list[str] = []
    low, high = node.get("minimum"), node.get("maximum")
    if low is not None and high is not None:
        kind = "Integer" if node.get("type") == "integer" else "Number"
        sentences.append(f"{kind} from {low} to {high}.")
    elif low is not None:
        sentences.append(f"At least {low}.")
    elif high is not None:
        sentences.append(f"At most {high}.")
    if "exclusiveMinimum" in node:
        sentences.append(f"Greater than {node['exclusiveMinimum']}.")
    if "exclusiveMaximum" in node:
        sentences.append(f"Less than {node['exclusiveMaximum']}.")
    if "multipleOf" in node:
        sentences.append(f"Multiple of {node['multipleOf']}.")
    sentences += _count_sentence(node.get("minLength"), node.get("maxLength"), "character")
    sentences += _count_sentence(node.get("minItems"), node.get("maxItems"), "item")
    if "format" in node:
        sentences.append(f"Format: {node['format']}.")
    if "pattern" in node:
        pattern = node["pattern"]
        hhmm = pattern == HHMM_PATTERN
        sentences.append("Format: HH:MM (24-hour)." if hhmm else f"Matches the pattern {pattern}.")
    return sentences


def _described(kept: dict[str, Any], sentences: list[str]) -> dict[str, Any]:
    if not sentences:
        return kept
    existing = kept.get("description", "")
    if existing and existing[-1] not in ".!?":
        existing += "."
    return kept | {"description": " ".join([existing, *sentences] if existing else sentences)}


def _without_keys(node: Any, names: bool = False) -> Any:
    """``names``: the keys of this mapping are field names, kept even if one reads like a keyword."""
    if isinstance(node, dict):
        kept = {
            k: _without_keys(v, not names and k in NAME_MAPS)
            for k, v in node.items()
            if names or k not in DROPPED_SCHEMA_KEYS
        }
        return kept if names else _described(kept, _limit_sentences(node))
    if isinstance(node, list):
        return [_without_keys(item) for item in node]
    return node


def wire_schema(model: type[ItineraryOutput] = ItineraryOutput) -> dict[str, Any]:
    """The output schema as sent (§8.7): no DROPPED_SCHEMA_KEYS; their limits become descriptions."""
    schema: dict[str, Any] = _without_keys(model.model_json_schema())
    return schema


def thinking_level(model_id: str) -> str:
    return "minimal" if model_id in MINIMAL_THINKING_MODELS else "low"


def _key_invalid(body: object) -> bool:
    """True when the error body's details carry the API_KEY_INVALID reason."""
    if isinstance(body, list) and body:  # the REST API wraps the error in a list
        body = body[0]
    error = body.get("error") if isinstance(body, Mapping) else None
    details = error.get("details") if isinstance(error, Mapping) else None
    return any(
        isinstance(d, Mapping) and d.get("reason") == "API_KEY_INVALID"
        for d in (details if isinstance(details, list) else [])
    )


def _error_code(body: object) -> str:
    """The snake_case error code of a vendor error body; its message is never read."""
    if _key_invalid(body):
        return "api_key_invalid"
    error = body.get("error") if isinstance(body, Mapping) else None
    code = error.get("code") if isinstance(error, Mapping) else None
    return code.lower() if isinstance(code, str) else ""


def _retry_after_s(headers: httpx.Headers, *, now: datetime | None = None) -> float | None:
    try:
        value = headers["retry-after"]
    except KeyError:
        return None
    try:
        delay = float(value)
    except ValueError:
        try:
            delay = (parsedate_to_datetime(value) - (now or datetime.now(UTC))).total_seconds()
        except (TypeError, ValueError, OverflowError):
            return None
    return delay if math.isfinite(delay) and delay >= 0 else None


def map_status_error(status: int, code: str, headers: httpx.Headers) -> ProviderError:
    """The shared error of an HTTP failure (§8.4). The code is read before the status."""
    if code in BLOCKED_CODES:
        return ProviderInvalidOutput("blocked")
    if status == 402 or code == "quota_exceeded":
        return ProviderQuotaExhausted(
            "Gemini quota exhausted", retry_after_s=_retry_after_s(headers)
        )
    if status == 429:
        return ProviderRateLimited("Gemini rate limit", retry_after_s=_retry_after_s(headers))
    if status in (401, 403) or code == "api_key_invalid":  # a wrong or revoked key is a 400
        return ProviderAuthError("Gemini refused the key")
    if status in (408, 504):
        return ProviderTimeout("Gemini deadline exceeded")
    if status >= 500:
        return ProviderUnavailable(f"Gemini unavailable: HTTP {status}")
    return ProviderBadRequest(f"Gemini refused the request: HTTP {status}")


def _models_api_code(error: genai_errors.APIError) -> str:
    """The code ``map_status_error`` reads, from a models API error. Its message is never read.

    That API answers RESOURCE_EXHAUSTED for both limits; a per-day quota ID marks the daily quota.
    Unverified without a key (PD-IMP-312-2).
    """
    if _key_invalid(error.details):
        return "api_key_invalid"
    body = error.details if isinstance(error.details, Mapping) else {}
    details = body.get("error", {}).get("details") if isinstance(body.get("error"), Mapping) else []
    for detail in details if isinstance(details, list) else []:
        violations = detail.get("violations") if isinstance(detail, Mapping) else None
        for violation in violations if isinstance(violations, list) else []:
            if isinstance(violation, Mapping) and "PerDay" in str(violation.get("quotaId")):
                return "quota_exceeded"
    return (error.status or "").lower()


def _embed_text(model_id: str, text: str, purpose: EmbeddingPurpose, title: str | None) -> str:
    """A1 §6.5: gemini-embedding-2 takes no task type, so the purpose goes in a prefix."""
    if model_id != EMBEDDING_2:
        return text
    if purpose == "query":
        return f"task: search result | query: {text}"
    return f"title: {title or 'none'} | text: {text}"


def _embed_vector(embedding: types.ContentEmbedding) -> list[float]:
    values = embedding.values or []
    if len(values) != EMBEDDING_DIMENSIONS or not any(values):
        raise ProviderInvalidOutput("schema_violation")
    return l2_normalised(values)


def _usage(interaction: Interaction) -> UsageMetadata:
    usage = interaction.usage
    if usage is None:
        return UsageMetadata(
            input_tokens=None, output_tokens=None, thinking_tokens=None, total_tokens=None
        )
    return UsageMetadata(
        input_tokens=usage.total_input_tokens,
        output_tokens=usage.total_output_tokens,
        thinking_tokens=usage.total_thought_tokens,
        total_tokens=usage.total_tokens,
    )


def parse_output(
    interaction: Interaction, model: type[ItineraryOutput] = ItineraryOutput
) -> ItineraryOutput:
    """The answer of a finished interaction, or the invalid-output kind saying why not (§8.4)."""
    codes = {(error.code or "").lower() for error in interaction.errors or []}
    if codes & BLOCKED_CODES:
        raise ProviderInvalidOutput("blocked")
    if interaction.status in TRUNCATED_STATUSES:
        raise ProviderInvalidOutput("truncated")
    if interaction.status != "completed":
        raise ProviderUnavailable(f"Gemini interaction ended {interaction.status}")
    text = interaction.output_text
    if not text or not text.strip():
        raise ProviderInvalidOutput("empty")
    try:
        data = json.loads(text)
    except ValueError:
        raise ProviderInvalidOutput("malformed_json") from None
    try:
        return model.model_validate(data)
    except ValidationError:
        raise ProviderInvalidOutput("schema_violation") from None


class GeminiProvider:
    name: Literal["GEMINI"] = "GEMINI"

    def __init__(
        self,
        settings: Settings,
        http_client: httpx.AsyncClient | None = None,
        *,
        breaker: CircuitBreaker | None = None,
        clock: Callable[[], float] | None = None,
        sleep: Callable[[float], Awaitable[None]] | None = None,
    ) -> None:
        self._api_key = settings.gemini_api_key.get_secret_value()
        self._model_id = settings.gemini_model_id
        fallback = settings.gemini_fallback_model_id
        self._fallback_model_id = fallback if fallback != self._model_id else ""
        self.embedding_model_id = settings.gemini_embedding_model_id
        self._max_retries = settings.gemini_max_retries
        self._max_input_tokens = settings.ai_max_input_tokens
        self._max_output_tokens = settings.ai_max_output_tokens
        # Per attempt; ``_with_retries`` lowers it to what is left of the allowance.
        self._timeout_s = min(settings.gemini_timeout_s, GEMINI_TIME_ALLOWANCE_S)
        self._http_client = http_client
        self._breaker = breaker
        # Injectable, so tests never sleep for real (IMD-27); None looks the default up per call.
        self._clock = clock
        self._sleep = sleep
        self._client: genai.Client | None = None
        self._last_state: Health = "ok"

    @property
    def generation_settings(self) -> dict[str, str | int | float | bool]:
        """The names and values actually sent (§8.4 settings record)."""
        sent: dict[str, str | int | float | bool] = {
            "api_style": API_STYLE,
            "thinking_level": thinking_level(self._model_id),
            "structured_output": True,
            "timeout_s": self._timeout_s,
        }
        if self._max_output_tokens is not None:
            sent["max_output_tokens"] = self._max_output_tokens
        return sent

    def _vendor_client(self) -> genai.Client:
        if self._client is None:
            self._client = genai.Client(
                api_key=self._api_key,
                http_options=types.HttpOptions(
                    timeout=int(self._timeout_s * 1000),
                    retry_options=types.HttpRetryOptions(
                        attempts=0, http_status_codes=[NO_SDK_RETRY_STATUS]
                    ),
                    httpx_async_client=self._http_client,
                ),
            )
        return self._client

    async def _call_vendor(
        self,
        system_text: str,
        user_text: str,
        schema: dict[str, Any],
        timeout_s: float,
        model_id: str | None = None,
    ) -> Interaction:
        """The only vendor call (§8.4). Raises shared errors only, with none of the vendor's text."""
        model_id = model_id or self._model_id
        config: dict[str, Any] = {"thinking_level": thinking_level(model_id)}
        if self._max_output_tokens is not None:
            config["max_output_tokens"] = self._max_output_tokens
        try:
            async with asyncio.timeout(timeout_s):
                answer = await self._vendor_client().aio.interactions.create(
                    model=model_id,
                    system_instruction=system_text,
                    input=user_text,
                    store=False,
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": schema,
                    },
                    generation_config=config,
                    stream=False,
                    automatic_continuation=False,
                )
            return cast(Interaction, answer)  # stream=False: the SDK's union also lists a stream
        except (TimeoutError, APITimeoutError):
            raise ProviderTimeout("Gemini timed out") from None
        except APIStatusError as exc:
            raise map_status_error(
                exc.response.status_code, _error_code(exc.body), exc.response.headers
            ) from None
        except APIConnectionError:
            raise ProviderUnavailable("Gemini connection failed") from None
        except APIError:  # the body of a 200 answer that is not an Interaction
            raise ProviderInvalidOutput("malformed_json") from None

    async def generate_itinerary(
        self, request: GenerationRequest
    ) -> ProviderResult[ItineraryOutput]:
        if not self._api_key:
            raise ProviderAuthError("GEMINI_API_KEY is not set")
        if not self._model_id:
            raise ProviderBadRequest("GEMINI_MODEL_ID is not set")
        request, _ = enforce_input_limit(request, self._max_input_tokens)
        try:
            template = registry.load(request.prompt_template_id, request.prompt_version)
            system_text, user_text = template.prompt(request)
        except (registry.PromptTemplateNotFound, registry.PromptRenderError):
            raise ProviderBadRequest("the prompt template cannot be rendered") from None
        output_model = OUTPUT_MODELS[template.meta.output_schema_version]

        started = time.perf_counter()
        clock = self._clock or time.monotonic
        deadline = clock() + GEMINI_TIME_ALLOWANCE_S
        schema = wire_schema(output_model)
        repair = request.repair_context is not None

        async def attempt(timeout_s: float) -> tuple[Interaction, ItineraryOutput]:
            interaction = await self._call_vendor(system_text, user_text, schema, timeout_s)
            return interaction, parse_output(interaction, output_model)

        used_model: str | None = None
        fallback_from: Literal["provider_rate_limited", "provider_unavailable"] | None = None
        try:
            try:
                # §8.13: the repair call has its own 25 s and no transport retry.
                interaction, output = await self._with_retries(attempt, repair=repair)
            except (ProviderRateLimited, ProviderUnavailable) as primary:
                # IMD-222: one call with the fallback model, never for a repair, never looped.
                left = deadline - clock()
                if not self._fallback_model_id or repair or left <= 0:
                    raise
                try:
                    interaction = await self._call_vendor(
                        system_text,
                        user_text,
                        schema,
                        min(self._timeout_s, left),
                        model_id=self._fallback_model_id,
                    )
                    output = parse_output(interaction, output_model)
                except ProviderError:
                    raise primary from None  # the path of today continues (IMD-33)
                used_model = self._fallback_model_id
                rate_limited = isinstance(primary, ProviderRateLimited)
                fallback_from = "provider_rate_limited" if rate_limited else "provider_unavailable"
        except ProviderAuthError:
            self._last_state = "down"
            raise
        except (ProviderInvalidOutput, ProviderBadRequest):
            self._last_state = "ok"  # the service answered
            raise
        except ProviderError:
            self._last_state = "degraded"
            raise
        self._last_state = "ok"
        return ProviderResult[ItineraryOutput](
            output=output,
            usage=_usage(interaction),
            finish_reason=interaction.status,
            latency_ms=round((time.perf_counter() - started) * 1000),
            provider_request_id=interaction.id or None,
            model_id=used_model,
            fallback_from=fallback_from,
        )

    async def modify_itinerary(
        self, request: ModificationRequest
    ) -> ProviderResult[EditOperations]:
        raise ProviderBadRequest("modify_itinerary not enabled in the MVP")

    async def _call_embed_vendor(
        self,
        contents: list[types.Content],
        config: types.EmbedContentConfig,
        timeout_s: float,
    ) -> types.EmbedContentResponse:
        """The only embedding call (A1 §6.5). Raises shared errors only, with no vendor text."""
        try:
            async with asyncio.timeout(timeout_s):
                return await self._vendor_client().aio.models.embed_content(
                    model=self.embedding_model_id,
                    contents=cast(types.ContentListUnion, contents),
                    config=config,
                )
        except (TimeoutError, httpx.TimeoutException):
            raise ProviderTimeout("Gemini embedding timed out") from None
        except genai_errors.APIError as exc:
            raise map_status_error(
                exc.code,
                _models_api_code(exc),
                httpx.Headers(getattr(exc.response, "headers", None) or {}),
            ) from None
        except httpx.TransportError:
            raise ProviderUnavailable("Gemini connection failed") from None
        except ValueError:  # the body of a 200 answer that is not an embedding response
            raise ProviderInvalidOutput("malformed_json") from None

    async def _with_retries[T](
        self, call: Callable[[float], Awaitable[T]], *, repair: bool = False
    ) -> T:
        """§8.4: at most MAX_ATTEMPTS (1 + GEMINI_MAX_RETRIES) inside the 70 s allowance.

        Only timeouts, rate limits and outages are retried, after 1, 2, 4 s with ±25 % jitter, or
        ``retry_after_s`` if longer; a wait that would reach the end of the allowance is not made,
        so no attempt starts once it is spent. Each attempt gets min(GEMINI_TIMEOUT_S, time left).
        A repair call (§8.13) makes one attempt inside its own 25 s allowance.
        """
        clock = self._clock or time.monotonic
        deadline = clock() + (REPAIR_TIME_ALLOWANCE_S if repair else GEMINI_TIME_ALLOWANCE_S)
        attempts = 1 if repair else min(1 + self._max_retries, MAX_ATTEMPTS)
        attempt = 0
        while True:
            try:
                return await call(min(self._timeout_s, deadline - clock()))
            except RETRYABLE as exc:
                backoff = BACKOFF_BASE_S * 2**attempt
                delay = backoff * random.uniform(1 - BACKOFF_JITTER, 1 + BACKOFF_JITTER)  # noqa: S311
                if isinstance(exc, ProviderRateLimited) and exc.retry_after_s is not None:
                    delay = max(delay, exc.retry_after_s)
                if attempt + 1 >= attempts or delay >= deadline - clock():
                    raise
            attempt += 1
            await (self._sleep or asyncio.sleep)(delay)

    async def embed_texts(
        self,
        texts: Sequence[str],
        purpose: EmbeddingPurpose,
        titles: Sequence[str | None] | None = None,
    ) -> EmbeddingResult:
        check_embed_input(texts, titles)
        if not self._api_key:
            raise ProviderAuthError("GEMINI_API_KEY is not set")
        if self.embedding_model_id not in GEMINI_EMBEDDING_MODELS:
            raise ProviderBadRequest("GEMINI_EMBEDDING_MODEL_ID is not set or not supported")
        model_id = self.embedding_model_id
        started = time.perf_counter()
        # One Content per text: gemini-embedding-2 merges the parts of one content into one vector.
        contents = [
            types.Content(
                parts=[types.Part(text=_embed_text(model_id, text, purpose, title))],
            )
            for text, title in zip(texts, titles or [None] * len(texts), strict=True)
        ]
        config = types.EmbedContentConfig(
            output_dimensionality=EMBEDDING_DIMENSIONS,
            task_type=None if model_id == EMBEDDING_2 else EMBED_TASK_TYPES[purpose],
        )
        response = await self._with_retries(
            lambda timeout_s: self._call_embed_vendor(contents, config, timeout_s)
        )
        embeddings = response.embeddings or []
        if len(embeddings) != len(texts):
            raise ProviderInvalidOutput("schema_violation")
        return EmbeddingResult(
            vectors=[_embed_vector(embedding) for embedding in embeddings],
            model_id=model_id,
            usage=UsageMetadata(),  # the Gemini API reports no embedding token counts
            latency_ms=round((time.perf_counter() - started) * 1000),
        )

    async def health_check(self) -> HealthStatus:
        """From the configuration, the breaker and the last call; never a generation call."""
        status: Health = self._last_state
        detail = None if status == "ok" else f"last Gemini call: {status}"
        breaker = self._breaker.state if self._breaker else "closed"
        if breaker != "closed":  # down while open, degraded while half-open (§8.4, API-02)
            status = "down" if breaker == "open" else "degraded"
            detail = f"circuit breaker {breaker.replace('_', '-')}"
        if not self._api_key or not self._model_id:
            status, detail = "down", "GEMINI_API_KEY or GEMINI_MODEL_ID is not set"
        return HealthStatus(status=status, detail=detail, checked_at=datetime.now(UTC))

    def get_model_metadata(self) -> ModelMetadata:
        return ModelMetadata(
            provider=self.name,
            model_id=self._model_id,
            adapter_version=ADAPTER_VERSION,
            supports_structured_output=True,
            max_input_tokens=self._max_input_tokens,
            max_output_tokens=self._max_output_tokens,
        )
