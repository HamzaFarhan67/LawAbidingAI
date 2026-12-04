"""Chronological timeline endpoint."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.permissions import CaseAccess, get_case_access
from app.db.session import get_db
from app.schemas.timeline import TimelineResponse
from app.services import timeline_service

router = APIRouter(tags=["timeline"])

_VALID_VIEWS = {"combined", "witness", "compare"}


@router.get("/cases/{case_id}/timeline", response_model=TimelineResponse)
def get_timeline(
    view: str = Query(default="combined"),
    witness_ids: str | None = Query(default=None),
    include_proposed: bool = Query(default=False),
    presentation: bool = Query(default=False),
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> TimelineResponse:
    if view not in _VALID_VIEWS:
        raise AppError(
            422,
            "invalid_timeline_view",
            "Timeline view must be combined, witness or compare.",
            field="view",
        )
    parsed_witness_ids = [
        item.strip() for item in (witness_ids or "").split(",") if item.strip()
    ]
    return timeline_service.build_timeline(
        db,
        access,
        view=view,
        witness_ids=parsed_witness_ids,
        include_proposed=include_proposed,
        presentation=presentation,
    )
