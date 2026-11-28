"""Clarification state and answer endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.permissions import (
    TestimonyAccess,
    ensure_case_operator,
    get_testimony_access,
)
from app.db.session import get_db
from app.schemas.processing import ClarificationRespond, ClarificationStateRead
from app.services import clarification_service

router = APIRouter(tags=["clarification"])


@router.get(
    "/testimonies/{testimony_id}/clarification",
    response_model=ClarificationStateRead,
)
def get_clarification(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> ClarificationStateRead:
    return clarification_service.state_for(db, access.testimony.id)


@router.post(
    "/testimonies/{testimony_id}/clarification/respond",
    response_model=ClarificationStateRead,
)
def respond_to_clarification(
    payload: ClarificationRespond,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> ClarificationStateRead:
    ensure_case_operator(access.case_access)
    return clarification_service.respond(db, access, payload)
