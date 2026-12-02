"""Review queue, approval and rejection endpoints. Operator only."""

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.orm import Session

from app.core.permissions import (
    CaseAccess,
    ensure_case_operator,
    get_current_user,
    require_case_access,
    require_case_operator,
)
from app.db.session import get_db
from app.models.timeline import TimelineUpdate
from app.models.user import User
from app.schemas.approval import (
    ApprovalResponse,
    RejectionResponse,
    RejectRequest,
    UpdateDetailRead,
    UpdateSummaryRead,
)
from app.services import approval_service, correlation_service, timeline_version_service

router = APIRouter(tags=["approvals"])


def _operator_update(
    update_id: str, db: Session, user: User
) -> tuple[TimelineUpdate, CaseAccess]:
    update = approval_service.get_update(db, update_id)
    access = require_case_access(db, user, update.case_id)
    ensure_case_operator(access)
    return update, access


@router.get("/cases/{case_id}/updates/pending", response_model=list[UpdateSummaryRead])
def list_pending_updates(
    access: CaseAccess = Depends(require_case_operator),
    db: Session = Depends(get_db),
) -> list[UpdateSummaryRead]:
    return approval_service.to_summaries(
        db, approval_service.list_pending(db, access.case.id)
    )


@router.get("/cases/{case_id}/updates", response_model=list[UpdateSummaryRead])
def list_updates(
    status: str | None = Query(default=None),
    access: CaseAccess = Depends(require_case_operator),
    db: Session = Depends(get_db),
) -> list[UpdateSummaryRead]:
    return approval_service.to_summaries(
        db, approval_service.list_updates(db, access.case.id, status)
    )


@router.get("/updates/{update_id}", response_model=UpdateDetailRead)
def get_update(
    update_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UpdateDetailRead:
    update, _ = _operator_update(update_id, db, user)
    return approval_service.to_detail(db, update)


@router.post("/updates/{update_id}/approve", response_model=ApprovalResponse)
def approve_update(
    update_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ApprovalResponse:
    update, access = _operator_update(update_id, db, user)
    approved, version = approval_service.approve(db, access, update)
    return ApprovalResponse(
        update=approval_service.to_summaries(db, [approved])[0],
        version=timeline_version_service.to_summaries(db, [version])[0],
    )


@router.post("/updates/{update_id}/reject", response_model=RejectionResponse)
def reject_update(
    update_id: str,
    body: RejectRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RejectionResponse:
    update, access = _operator_update(update_id, db, user)
    rejected, affected = approval_service.reject(db, access, update, body.reason)
    if affected:
        # Recompute outside the request transaction, using the Phase 5 path.
        background_tasks.add_task(correlation_service.recompute_dependents, affected)
    return RejectionResponse(
        update=approval_service.to_summaries(db, [rejected])[0],
        recomputed_update_ids=affected,
    )
