"""Case routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.permissions import CaseAccess, get_case_access, get_current_user, require_operator
from app.db.session import get_db
from app.models.user import User
from app.schemas.case import CaseCreate, CaseRead
from app.services import case_service

router = APIRouter(prefix="/cases", tags=["cases"])


@router.post("", response_model=CaseRead, status_code=201)
def create_case(
    payload: CaseCreate,
    user: User = Depends(require_operator),
    db: Session = Depends(get_db),
) -> CaseRead:
    return case_service.create_case(db, user, payload)


@router.get("", response_model=list[CaseRead])
def list_cases(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CaseRead]:
    return case_service.list_cases(db, user)


@router.get("/{case_id}", response_model=CaseRead)
def get_case(
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> CaseRead:
    return case_service.to_read(db, access.case, role=access.membership.role)
