"""Timezone helpers.

All persisted timestamps are UTC. SQLite drops tzinfo, so API serialisation treats a
naive value as UTC rather than local time.
"""

from datetime import UTC, datetime


def utcnow() -> datetime:
    return datetime.now(UTC)


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)
