"""Audit trail writes. Callers own the transaction."""

from typing import Any

from sqlalchemy.orm import Session

from app.models.audit import AuditLog


def record(
    db: Session,
    *,
    action: str,
    target_type: str,
    target_id: str | None = None,
    case_id: str | None = None,
    user_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        case_id=case_id,
        user_id=user_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        log_metadata=metadata or {},
    )
    db.add(entry)
    return entry
