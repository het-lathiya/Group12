"""Provider factory: the one active ModelProvider chosen by AI_PROVIDER (specification §8.4, FR-043).

This is the only module that imports concrete adapters (§4.4, ``.importlinter`` vendor-adapters).
Each adapter is imported inside its own branch, so a process loads only the adapter it uses. The
provider is built once per process from ``Settings``; keys are read only from ``Settings`` (the
environment), never from a file in the repository (TC-013), and no message holds a value.

- MOCK: ``MockProvider`` with MOCK_PROVIDER_SCENARIO and APP_ENV.
- GEMINI: ``GeminiProvider``. Without a key or model ID its health is ``down`` and generations end
  ``failed`` with ``config_error``, and the app keeps running (§8.4: a down provider never stops
  the app). A missing key already stops start-up in staging and production
  (``app.core.config.check_settings``).
- GROQ: ``GroqProvider`` (IMD-223); Gemini embeddings stay delegated to the Gemini provider.
  ``get_groq_provider`` builds the optional second provider only when both settings are present.
- FINETUNED_MODEL: refused with ``ProviderBadRequest`` (IMD-92), "not enabled before Stage 2".

``breaker_for`` gives each provider its one ``CircuitBreaker`` (IMP-401); the Gemini adapter gets
the same instance, so its health check reports the breaker's state.

Key rotation: GEMINI_API_KEY and GROQ_API_KEY may each hold several comma-separated keys. Every
key gets its own provider and breaker; ``get_provider`` gives the first key's provider (start-up,
health, RAG indexing), and ``next_provider`` and ``get_groq_provider`` hand each generation the
next key in turn, skipping keys whose breaker is open (a key out of quota rests 15 min).
``other_keys`` lists the keys a generation may switch to after a rate-limit, quota or auth error.

``startup_provider`` is the start-up step of ``app.main``: it checks that PROMPT_TEMPLATE_VERSION
names an existing ``itinerary_generate`` template, builds the provider, calls ``health_check`` once
and logs the metadata. ``get_model_provider`` is the FastAPI dependency the generation code uses.
"""

import itertools
import logging
import weakref
from collections import defaultdict
from functools import cache
from typing import Annotated, Final, get_args

from fastapi import Depends, Request
from pydantic import SecretStr

from app.ai.breaker import CircuitBreaker
from app.ai.errors import ProviderBadRequest, ProviderConfigError
from app.ai.prompts import registry
from app.ai.providers.base import ModelProvider
from app.core.config import AiProvider, AppEnv, ConfigError, MockScenario, Settings, get_settings

logger = logging.getLogger(__name__)

GENERATE_TEMPLATE_ID: Final = "itinerary_generate"
FINETUNED_NOT_ENABLED: Final = (
    "AI_PROVIDER: the FINETUNED_MODEL adapter is not enabled before Stage 2"
)


_gemini_providers: dict[tuple[object, ...], ModelProvider] = {}
_groq_providers: dict[tuple[object, ...], ModelProvider] = {}
_breakers: "weakref.WeakKeyDictionary[ModelProvider, CircuitBreaker]" = weakref.WeakKeyDictionary()
_turns: defaultdict[str, "itertools.count[int]"] = defaultdict(itertools.count)


def breaker_for(provider: ModelProvider) -> CircuitBreaker:
    """The provider's circuit breaker, created on first use (one instance per provider)."""
    if provider not in _breakers:
        _breakers[provider] = CircuitBreaker()
    return _breakers[provider]


@cache
def _build(  # ai_provider is a str: a value that bypassed Settings is refused below
    ai_provider: str, app_env: AppEnv, scenario: MockScenario
) -> ModelProvider:
    if ai_provider == "MOCK":
        from app.ai.providers.mock import MockProvider

        return MockProvider(scenario, app_env=app_env)
    if ai_provider == "FINETUNED_MODEL":
        from app.ai.providers.finetuned import FineTunedProvider

        try:
            return FineTunedProvider()
        except ProviderBadRequest as exc:  # IMD-92: the Stage 1 stub refuses to be built
            raise ProviderBadRequest(FINETUNED_NOT_ENABLED) from exc
    allowed = ", ".join(get_args(AiProvider))
    raise ProviderConfigError(f"AI_PROVIDER must be one of {allowed}")


def get_provider(settings: Settings | None = None) -> ModelProvider:
    """The process's provider for these settings (built once, then reused)."""
    settings = settings or get_settings()
    if settings.ai_provider in ("GEMINI", "GROQ"):
        return _pool(settings, settings.ai_provider)[0]
    return _build(settings.ai_provider, settings.app_env, settings.mock_provider_scenario)


def _per_key(settings: Settings, field: str) -> list[Settings]:
    """One Settings per comma-separated key of ``field``; a single key gives [settings]."""
    keys = [k.strip() for k in getattr(settings, field).get_secret_value().split(",")]
    keys = [k for k in keys if k]
    if len(keys) <= 1:
        return [settings]
    return [settings.model_copy(update={field: SecretStr(k)}) for k in keys]


def _pool(settings: Settings, name: str) -> list[ModelProvider]:
    if name == "GEMINI":
        return [_gemini(s) for s in _per_key(settings, "gemini_api_key")]
    return [_groq(s) for s in _per_key(settings, "groq_api_key")]


def _pick(pool: list[ModelProvider], name: str) -> ModelProvider:
    """The next key in turn whose breaker is not open; all open gives the next one anyway."""
    start = next(_turns[name])
    order = [(start + i) % len(pool) for i in range(len(pool))]
    index = next((i for i in order if breaker_for(pool[i]).state != "open"), order[0])
    if len(pool) > 1:
        logger.info("%s key %d of %d", name, index + 1, len(pool))  # an index, never the key
    return pool[index]


def next_provider(provider: ModelProvider, settings: Settings | None = None) -> ModelProvider:
    """The provider for one generation: the next configured key; any other provider as given."""
    settings = settings or get_settings()
    name = settings.ai_provider
    if name not in ("GEMINI", "GROQ") or provider is not get_provider(settings):
        return provider
    return _pick(_pool(settings, name), name)


def other_keys(failed: ModelProvider, settings: Settings | None = None) -> list[ModelProvider]:
    """The configured keys after ``failed``, in turn, leaving out those whose breaker is open."""
    settings = settings or get_settings()
    if settings.ai_provider not in ("GEMINI", "GROQ"):
        return []
    pool = _pool(settings, settings.ai_provider)
    if failed not in pool:
        return []
    i = pool.index(failed)
    return [p for p in pool[i + 1 :] + pool[:i] if breaker_for(p).state != "open"]


def _gemini(settings: Settings) -> ModelProvider:
    # Settings is not hashable, so this cache is keyed by the values the adapter reads.
    key = (
        settings.gemini_api_key.get_secret_value(),
        settings.gemini_model_id,
        settings.gemini_fallback_model_id,
        settings.gemini_embedding_model_id,
        settings.gemini_timeout_s,
        settings.gemini_max_retries,
        settings.ai_max_input_tokens,
        settings.ai_max_output_tokens,
    )
    if key not in _gemini_providers:
        from app.ai.providers.gemini import GeminiProvider

        breaker = CircuitBreaker()
        provider = GeminiProvider(settings, breaker=breaker)
        _breakers[provider] = breaker
        _gemini_providers[key] = provider
    return _gemini_providers[key]


def get_groq_provider(settings: Settings | None = None) -> ModelProvider | None:
    """IMD-223: the optional second provider; either setting unset keeps today's path."""
    settings = settings or get_settings()
    key, model = settings.groq_api_key.get_secret_value().strip(), settings.groq_model_id.strip()
    if not key or not model or key.startswith("<") or model.startswith("<"):
        return None
    return _pick(_pool(settings, "GROQ"), "GROQ")


def _groq(settings: Settings) -> ModelProvider:
    # IMD-112: retrieval keeps Gemini (its first key) and its lexical fallback
    embeddings = _gemini(_per_key(settings, "gemini_api_key")[0])
    key = (
        settings.groq_api_key.get_secret_value(),
        settings.groq_model_id,
        settings.gemini_timeout_s,
        settings.gemini_max_retries,
        settings.ai_max_input_tokens,
        settings.ai_max_output_tokens,
        embeddings,
    )
    if key not in _groq_providers:
        from app.ai.providers.groq import GroqProvider

        _groq_providers[key] = GroqProvider(settings, embeddings=embeddings)
    return _groq_providers[key]


def reset_provider_cache() -> None:
    """Forget the built providers (tests only)."""
    _build.cache_clear()
    _gemini_providers.clear()
    _groq_providers.clear()
    _breakers.clear()
    _turns.clear()


async def startup_provider(settings: Settings) -> ModelProvider:
    """§8.4 start-up: template check, provider, one health check and the metadata in the log.

    Raises ``ConfigError`` naming the variable (never a value) when the process must not start.
    """
    version = settings.prompt_template_version
    try:
        registry.load(GENERATE_TEMPLATE_ID, version)
    except registry.PromptTemplateNotFound:
        raise ConfigError(
            [
                f"PROMPT_TEMPLATE_VERSION: no {GENERATE_TEMPLATE_ID} template for version "
                f"{version!r} in app/ai/prompts/templates"
            ]
        ) from None
    try:
        provider = get_provider(settings)
    except ProviderConfigError as exc:
        raise ConfigError([str(exc)]) from None

    health = await provider.health_check()
    metadata = provider.get_model_metadata()
    logger.info(
        "model provider %s model %s adapter %s health %s",
        metadata.provider,
        metadata.model_id,
        metadata.adapter_version,
        health.status,
    )
    if health.status != "ok":
        # A down provider never stops the app: generations end failed with config_error (§8.4).
        logger.warning(
            "model provider %s is %s: %s", metadata.provider, health.status, health.detail
        )
    return provider


def get_model_provider(request: Request) -> ModelProvider:
    """FastAPI dependency: the provider resolved at start-up (tests may override it)."""
    provider: ModelProvider | None = getattr(request.app.state, "model_provider", None)
    if provider is None:
        provider = get_provider(request.app.state.settings)
        request.app.state.model_provider = provider
    return provider


ModelProviderDep = Annotated[ModelProvider, Depends(get_model_provider)]
