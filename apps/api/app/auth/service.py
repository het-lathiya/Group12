"""Profile service (MOD-B02): ensures, reads and updates the caller's profile (§3.4 rule 4, IMD-14;
the AI notice flag, IMD-24; the editable fields of FR-004, IMP-601)."""

import unicodedata
from typing import Any, Final
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import repository
from app.auth.iso_codes import COUNTRY_CODES, CURRENCY_CODES
from app.auth.schemas import Profile, ProfilePatch
from app.core.errors import NotFound, Unauthenticated, ValidationFailed
from app.schemas.common import ErrorDetail
from app.trips.schemas import PreferencesIn

# RUN-147: codes must be real ISO codes (app/auth/iso_codes.py), not only the right shape.
CURRENCY_MESSAGE: Final = "Enter a three-letter ISO 4217 code, such as INR."
COUNTRY_MESSAGE: Final = "Enter a valid two-letter country code, such as IN."
DISPLAY_NAME_MESSAGE: Final = "Display name must contain letters (1 to 60 characters)."
NOT_DEFAULTS: Final = ("notes", "must_visit_place_ids")  # IMD-16: trip-only PreferencesIn keys


async def get_or_create_profile(
    session: AsyncSession, user_id: UUID, *, mirror_auth_user: bool = False
) -> None:
    """Create the profile row on the first authenticated call; later calls change nothing.

    Called only by the CurrentUser dependency; trips.user_id references profiles.id, so the row
    must exist before any trip is written. With ``mirror_auth_user`` (DB_AUTH_STUB, A1 §5.1) the
    user's auth.users row is created first, in the same transaction, for a database whose auth
    schema is the stub and whose users live in hosted Supabase Auth.
    """
    if mirror_auth_user:
        await repository.mirror_auth_user(session, user_id)
    if not await repository.insert_if_absent(session, user_id):
        # A valid token for an account that no longer exists in auth.users.
        raise Unauthenticated()


async def get_profile(session: AsyncSession, user_id: UUID, email: str | None) -> Profile:
    row = await repository.get(session, user_id)
    if row is None:
        raise NotFound()
    return Profile(
        id=row.id,
        email=email,
        display_name=row.display_name,
        home_country=row.home_country,
        preferred_currency=row.preferred_currency,
        default_preferences=row.default_preferences,
        ai_notice_ack_at=row.ai_notice_ack_at,
    )


async def update_profile(
    session: AsyncSession, user_id: UUID, email: str | None, patch: ProfilePatch
) -> Profile:
    """API-04: change the fields sent (FR-004); null clears a text field. Every rule is checked
    before anything is written, so a 422 changes nothing."""
    sent = patch.model_fields_set
    details: list[ErrorDetail] = []
    values: dict[str, Any] = {}
    if "ai_notice_acknowledged" in sent and patch.ai_notice_acknowledged is not True:
        details.append(ErrorDetail(field="ai_notice_acknowledged", message="It must be true."))
    if "display_name" in sent:
        # 1 to 60 characters after trimming is checked by ProfilePatch.
        if patch.display_name is not None and not valid_display_name(patch.display_name):
            details.append(ErrorDetail(field="display_name", message=DISPLAY_NAME_MESSAGE))
        values["display_name"] = patch.display_name
    for name, codes, message in (
        ("preferred_currency", CURRENCY_CODES, CURRENCY_MESSAGE),
        ("home_country", COUNTRY_CODES, COUNTRY_MESSAGE),
    ):
        if name in sent:
            value = getattr(patch, name)
            if value is not None and value not in codes:
                details.append(ErrorDetail(field=name, message=message))
            values[name] = value
    if "default_preferences" in sent:
        defaults, errors = _default_preferences(patch.default_preferences or {})
        details.extend(errors)
        values["default_preferences"] = defaults
    if details:
        raise ValidationFailed(details=details)
    await repository.update_profile(
        session, user_id, values, acknowledge=patch.ai_notice_acknowledged is True
    )
    return await get_profile(session, user_id, email)


def valid_display_name(name: str) -> bool:
    """RUN-147: 1 to 60 characters once trimmed, at least one letter, no control characters and
    no angle brackets."""
    clean = name.strip()
    return (
        1 <= len(clean) <= 60
        and any(ch.isalpha() for ch in clean)
        and not any(unicodedata.category(ch) == "Cc" for ch in clean)
        and "<" not in clean
        and ">" not in clean
    )


def _default_preferences(raw: dict[str, Any]) -> tuple[dict[str, Any], list[ErrorDetail]]:
    """IMD-16: the PreferencesIn rules without notes and must-visit places; omitted keys take the
    PreferencesIn defaults, so a new trip can be prefilled from the stored object as it is."""
    field = "default_preferences"
    errors = [
        ErrorDetail(field=f"{field}.{key}", message="This preference belongs to a trip only.")
        for key in NOT_DEFAULTS
        if key in raw
    ]
    try:
        parsed = PreferencesIn.model_validate(
            {k: v for k, v in raw.items() if k not in NOT_DEFAULTS}
        )
    except ValidationError as exc:
        errors.extend(
            ErrorDetail(
                field=".".join([field, *(str(part) for part in error["loc"])]),
                message=error["msg"],
            )
            for error in exc.errors()
        )
        return {}, errors
    return parsed.model_dump(mode="json", exclude=set(NOT_DEFAULTS)), errors


async def ai_notice_acknowledged(session: AsyncSession, user_id: UUID) -> bool:
    """Whether the caller has acknowledged the AI-provider notice (IMD-24, NFR-021)."""
    row = await repository.get(session, user_id)
    return row is not None and row.ai_notice_ack_at is not None
