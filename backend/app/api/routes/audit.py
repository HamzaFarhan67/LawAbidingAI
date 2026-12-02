"""Case audit history. Operator only; never returns transcript or answer text."""

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import CaseAccess, require_case_operator
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.approval import AuditEntryRead

router = APIRouter(tags=["audit"])

# Keys that could carry witness wording or raw model output. Dropped at any depth.
_REDACTED_KEYS = {
    "transcript",
    "text",
    "answer",
    "answers",
    "excerpt",
    "excerpts",
    "source_excerpt",
    "raw",
    "raw_output",
    "content",
}


def scrub(value: Any) -> Any:
    if isinstance(value, dict):
        return {
            key: scrub(item)
            for key, item in value.items()
            if str(key).lower() not in _REDACTED_KEYS
        }
    if isinstance(value, list):
        return [scrub(item) for item in value]
    return value


@router.get("/cases/{case_id}/audit", response_model=list[AuditEntryRead])
def list_audit(
    limit: int = Query(default=100, ge=1, le=500),
    access: CaseAccess = Depends(require_case_operator),
    db: Session = Depends(get_db),
) -> list[AuditEntryRead]:
    rows = db.execute(
        select(AuditLog, User.name)
        .outerjoin(User, User.id == AuditLog.user_id)
        .where(AuditLog.case_id == access.case.id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
    ).all()
    return [
        AuditEntryRead(
            id=entry.id,
            action=entry.action,
            target_type=entry.target_type,
            target_id=entry.target_id,
            user_id=entry.user_id,
            actor_name=actor_name,
            metadata=scrub(entry.log_metadata or {}),
            created_at=entry.created_at,
        )
        for entry, actor_name in rows
    ]
