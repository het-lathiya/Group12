"""Groq chat completions through httpx (IMD-223); no vendor SDK or prompt changes.

The wire schema alone adapts io-1/io-2 to Groq's strict subset. Pydantic and the pipeline still
enforce the original contracts. Two transport attempts at most; a repair retries only a 429
with a Retry-After that fits. The pipeline also bounds calls by its remaining allowance.
"""

import asyncio
import json
import logging
import math
import random
import time
from collections.abc import Awaitable, Callable, Sequence
from datetime import UTC, datetime
from typing import Any, Final, Literal

import httpx
from pydantic import BaseModel, ValidationError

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
from app.ai.providers.base import ModelProvider, check_embed_input
from app.core.config import GEMINI_TIME_ALLOWANCE_S, REPAIR_TIME_ALLOWANCE_S, Settings
from app.schemas.ai import (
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

BASE_URL: Final = "https://api.groq.com/openai/v1"
ADAPTER_VERSION: Final = "groq-chat-1"
# Official supported-model lists checked 2026-11-28 (docs/decisions/accounts.md).
STRICT_MODELS: Final = frozenset(
    {"openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b", "meta-models/muse-spark-open"}
)
SCHEMA_MODELS: Final = STRICT_MODELS | {"openai/gpt-oss-safeguard-20b"}
RETRYABLE: Final = (ProviderTimeout, ProviderRateLimited, ProviderUnavailable)
logger = logging.getLogger(__name__)


def wire_schema(model: type[ItineraryOutput] = ItineraryOutput) -> dict[str, Any]:
    """Strict objects require every property; nullable fields retain their null union.

    Inline non-recursive definitions so each array item carries its object grammar directly.
    Remove annotation defaults and express literals with enums. Original value, length and
    count limits stay in the wire and the unchanged output model.
    """
    original = model.model_json_schema()
    definitions = original.get("$defs", {})

    def convert(node: Any, names: bool = False, seen: frozenset[str] = frozenset()) -> Any:
        if isinstance(node, list):
            return [convert(item, seen=seen) for item in node]
        if not isinstance(node, dict):
            return node
        if not names and "$ref" in node:
            reference = node["$ref"]
            prefix = "#/$defs/"
            if (
                not isinstance(reference, str)
                or not reference.startswith(prefix)
                or reference in seen
            ):
                raise ProviderBadRequest("Groq output schema needs a non-recursive local reference")
            definition = definitions.get(reference.removeprefix(prefix))
            if not isinstance(definition, dict):
                raise ProviderBadRequest("Groq output schema has an unresolved reference")
            node = definition | {key: value for key, value in node.items() if key != "$ref"}
            seen = seen | {reference}
        kept = {
            key: convert(value, not names and key == "properties", seen)
            for key, value in node.items()
            if names or key not in {"default", "$schema", "$id", "$defs"}
        }
        if not names:
            if "const" in kept:
                literal = kept.pop("const")
                if "enum" in kept and literal not in kept["enum"]:
                    raise ProviderBadRequest("Groq output schema has contradictory literals")
                kept["enum"] = [literal]
            if kept.get("type") == "object":
                kept["additionalProperties"] = False
                kept["required"] = list(kept.get("properties", {}))
        return kept

    schema: dict[str, Any] = convert(original)
    return schema


def response_format(model_id: str, model: type[ItineraryOutput]) -> dict[str, Any]:
    if model_id not in SCHEMA_MODELS:
        return {"type": "json_object"}
    return {
        "type": "json_schema",
        "json_schema": {
            "name": model.__name__,
            "strict": model_id in STRICT_MODELS,
            "schema": wire_schema(model),
        },
    }


def map_status_error(response: httpx.Response) -> ProviderError:
    """Classify by status and a safe code only; never expose the vendor's error message."""
    status = response.status_code
    try:
        data = response.json()
    except ValueError:
        data = None
    error = data.get("error") if isinstance(data, dict) else None
    code = error.get("code") if isinstance(error, dict) else None
    if status == 402:
        return ProviderQuotaExhausted("Groq quota exhausted")
    if status == 429:
        retry_after: float | None
        try:
            retry_after = float(response.headers["retry-after"])
            if not math.isfinite(retry_after) or retry_after < 0:
                retry_after = None
        except (KeyError, ValueError):
            retry_after = None
        return ProviderRateLimited("Groq rate limit", retry_after_s=retry_after)
    if status in (401, 403):
        return ProviderAuthError("Groq refused the key")
    if status == 408:
        return ProviderTimeout("Groq deadline exceeded")
    if status >= 500:
        return ProviderUnavailable(f"Groq unavailable: HTTP {status}")
    if isinstance(code, str) and code in {"json_validate_failed", "json_generation_failed"}:
        return ProviderInvalidOutput("schema_violation")
    if code == "content_policy_violation":
        return ProviderInvalidOutput("blocked")
    return ProviderBadRequest(f"Groq refused the request: HTTP {status}")


def _invalid_schema(error: ValidationError, model: type[BaseModel]) -> ProviderInvalidOutput:
    """Retain trusted field paths and error codes, never input values or unknown field names."""
    fields: set[str] = set()

    def collect(node: Any) -> None:
        if isinstance(node, dict):
            fields.update(node.get("properties", {}))
            for value in node.values():
                collect(value)
        elif isinstance(node, list):
            for value in node:
                collect(value)

    collect(model.model_json_schema())
    details = []
    for issue in error.errors(include_input=False, include_context=False, include_url=False):
        path = ".".join(
            str(part) if isinstance(part, int) or part in fields else "<field>"
            for part in issue["loc"]
        )
        details.append(f"{path or '<root>'}: {issue['type']}")
    logger.warning("Groq validation failed (%s): %s", model.__name__, "; ".join(details))
    return ProviderInvalidOutput("schema_violation", "schema_violation: " + "; ".join(details[:3]))


def _output_json(content: str) -> Any:
    """Accept one JSON document with a fence or surrounding prose, never repair its syntax."""
    try:
        return json.loads(content)
    except ValueError:
        starts = [pos for char in ("{", "[") if (pos := content.find(char)) >= 0]
        if not starts:
            raise ProviderInvalidOutput("malformed_json") from None
        try:
            output, end = json.JSONDecoder().raw_decode(content, min(starts))
        except ValueError:
            raise ProviderInvalidOutput("malformed_json") from None
        # Reject multiple/ambiguous documents instead of selecting whichever one validates.
        if any(char in content[end:] for char in ("{", "[")):
            raise ProviderInvalidOutput("malformed_json") from None
        return output


def parse_output(data: Any, model: type[ItineraryOutput]) -> tuple[ItineraryOutput, dict[str, Any]]:
    if not isinstance(data, dict):
        raise ProviderInvalidOutput("schema_violation")
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        raise ProviderInvalidOutput("empty")
    choice = choices[0]
    if choice.get("finish_reason") == "length":
        raise ProviderInvalidOutput("truncated")
    message = choice.get("message")
    if choice.get("finish_reason") == "content_filter" or (
        isinstance(message, dict) and message.get("refusal")
    ):
        raise ProviderInvalidOutput("blocked")
    content = message.get("content") if isinstance(message, dict) else None
    if not isinstance(content, str) or not content.strip():
        raise ProviderInvalidOutput("empty")
    output = _output_json(content)
    # A single unknown envelope key is harmless; schema fields and extra metadata stay strict.
    if (
        isinstance(output, dict)
        and len(output) == 1
        and not model.model_fields.keys() & output.keys()
    ):
        wrapped = next(iter(output.values()))
        if isinstance(wrapped, dict):
            output = wrapped
    try:
        return model.model_validate(output), choice
    except ValidationError as exc:
        raise _invalid_schema(exc, model) from None


def _usage(data: dict[str, Any]) -> UsageMetadata:
    usage = data.get("usage")
    usage = usage if isinstance(usage, dict) else {}
    details = usage.get("completion_tokens_details")
    details = details if isinstance(details, dict) else {}
    try:
        return UsageMetadata(
            input_tokens=usage.get("prompt_tokens"),
            output_tokens=usage.get("completion_tokens"),
            thinking_tokens=details.get("reasoning_tokens"),
            total_tokens=usage.get("total_tokens"),
        )
    except ValidationError as exc:
        raise _invalid_schema(exc, UsageMetadata) from None


class GroqProvider:
    name: Literal["GROQ"] = "GROQ"

    def __init__(
        self,
        settings: Settings,
        http_client: httpx.AsyncClient | None = None,
        *,
        embeddings: ModelProvider | None = None,
        clock: Callable[[], float] | None = None,
        sleep: Callable[[float], Awaitable[None]] | None = None,
    ) -> None:
        self._api_key = settings.groq_api_key.get_secret_value()
        self._model_id = settings.groq_model_id
        self.embedding_model_id = settings.gemini_embedding_model_id
        self._embeddings = embeddings
        self._http_client = http_client
        self._timeout_s = min(settings.gemini_timeout_s, GEMINI_TIME_ALLOWANCE_S)
        self._max_retries = min(settings.gemini_max_retries, 1)
        self._max_input_tokens = settings.ai_max_input_tokens
        self._max_output_tokens = settings.ai_max_output_tokens
        self._clock = clock or time.monotonic
        self._sleep = sleep or asyncio.sleep
        self._last_state: Literal["ok", "degraded", "down"] = "ok"

    @property
    def generation_settings(self) -> dict[str, str | int | float | bool]:
        sent: dict[str, str | int | float | bool] = {
            "api_style": "chat_completions",
            "structured_output": self._model_id in SCHEMA_MODELS,
            "timeout_s": self._timeout_s,
        }
        if self._max_output_tokens is not None:
            sent["max_output_tokens"] = self._max_output_tokens
        return sent

    async def _call_vendor(self, body: dict[str, Any], timeout_s: float) -> httpx.Response:
        async def post(client: httpx.AsyncClient) -> httpx.Response:
            return await client.post(
                f"{BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {self._api_key}"},
                json=body,
                timeout=timeout_s,
            )

        try:
            async with asyncio.timeout(timeout_s):
                if self._http_client is not None:
                    response = await post(self._http_client)
                else:
                    async with httpx.AsyncClient() as client:
                        response = await post(client)
        except (TimeoutError, httpx.TimeoutException):
            raise ProviderTimeout("Groq timed out") from None
        except httpx.TransportError:
            raise ProviderUnavailable("Groq connection failed") from None
        if response.is_error:
            raise map_status_error(response)
        return response

    async def generate_itinerary(
        self, request: GenerationRequest
    ) -> ProviderResult[ItineraryOutput]:
        if not self._api_key.strip():
            raise ProviderAuthError("GROQ_API_KEY is not set")
        if not self._model_id.strip():
            raise ProviderBadRequest("GROQ_MODEL_ID is not set")
        request, _ = enforce_input_limit(request, self._max_input_tokens)
        try:
            template = registry.load(request.prompt_template_id, request.prompt_version)
            system_text, user_text = template.prompt(request)
        except (registry.PromptTemplateNotFound, registry.PromptRenderError):
            raise ProviderBadRequest("the prompt template cannot be rendered") from None
        model = OUTPUT_MODELS[template.meta.output_schema_version]
        body: dict[str, Any] = {
            "model": self._model_id,
            "messages": [
                {"role": "system", "content": system_text},
                {"role": "user", "content": user_text},
            ],
            "response_format": response_format(self._model_id, model),
            "stream": False,
        }
        if self._max_output_tokens is not None:
            body["max_completion_tokens"] = self._max_output_tokens
        repair = request.repair_context is not None
        allowance = REPAIR_TIME_ALLOWANCE_S if repair else GEMINI_TIME_ALLOWANCE_S
        deadline = self._clock() + allowance
        started = time.perf_counter()
        attempts = 2 if repair else 1 + self._max_retries
        try:
            for attempt in range(attempts):
                left = deadline - self._clock()
                if left <= 0:
                    raise ProviderTimeout("Groq time allowance exhausted")
                try:
                    response = await self._call_vendor(body, min(self._timeout_s, left))
                    break
                except RETRYABLE as exc:
                    if repair:
                        if not isinstance(exc, ProviderRateLimited) or exc.retry_after_s is None:
                            raise
                        delay = exc.retry_after_s
                    else:
                        delay = 2**attempt * random.uniform(0.75, 1.25)  # noqa: S311
                        if isinstance(exc, ProviderRateLimited) and exc.retry_after_s is not None:
                            delay = max(delay, exc.retry_after_s)
                    if attempt + 1 == attempts or delay >= deadline - self._clock():
                        raise
                    await self._sleep(delay)
            try:
                data = response.json()
            except ValueError:
                raise ProviderInvalidOutput("malformed_json") from None
            output, choice = parse_output(data, model)
            result = ProviderResult[ItineraryOutput](
                output=output,
                usage=_usage(data),
                finish_reason=choice.get("finish_reason"),
                latency_ms=round((time.perf_counter() - started) * 1000),
                provider_request_id=data.get("id"),
                model_id=data.get("model") or self._model_id,
            )
        except ProviderAuthError:
            self._last_state = "down"
            raise
        except ProviderInvalidOutput as exc:
            self._last_state = "degraded"
            logger.warning("Groq invalid output: %s", exc.kind)
            raise
        except ProviderError:
            self._last_state = "degraded"
            raise
        except ValidationError as exc:
            self._last_state = "degraded"
            raise _invalid_schema(exc, ProviderResult[ItineraryOutput]) from None
        self._last_state = "ok"
        return result

    async def modify_itinerary(
        self, request: ModificationRequest
    ) -> ProviderResult[EditOperations]:
        raise ProviderBadRequest("modify_itinerary not enabled in the MVP")

    async def embed_texts(
        self,
        texts: Sequence[str],
        purpose: EmbeddingPurpose,
        titles: Sequence[str | None] | None = None,
    ) -> EmbeddingResult:
        check_embed_input(texts, titles)
        if self._embeddings is None:
            raise ProviderBadRequest("Gemini embeddings are not configured")
        return await self._embeddings.embed_texts(texts, purpose, titles)

    async def health_check(self) -> HealthStatus:
        configured = bool(self._api_key.strip() and self._model_id.strip())
        return HealthStatus(
            status=self._last_state if configured else "down",
            detail=None if configured else "GROQ_API_KEY or GROQ_MODEL_ID is not set",
            checked_at=datetime.now(UTC),
        )

    def get_model_metadata(self) -> ModelMetadata:
        return ModelMetadata(
            provider=self.name,
            model_id=self._model_id,
            adapter_version=ADAPTER_VERSION,
            supports_structured_output=True,  # JSON mode still goes through the same parser
            max_input_tokens=self._max_input_tokens,
            max_output_tokens=self._max_output_tokens,
        )
