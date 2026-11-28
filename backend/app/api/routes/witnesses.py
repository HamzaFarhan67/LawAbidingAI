"""Witness routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.permissions import (
    CaseAccess,
    WitnessAccess,
    get_case_access,
    get_witness_access,
    require_case_operator,
)
from app.db.session import get_db
from app.schemas.witness import WitnessCreate, WitnessRead
from app.services import witness_service

router = APIRouter(tags=["witnesses"])


@router.post("/cases/{case_id}/witnesses", response_model=WitnessRead, status_code=201)
def create_witness(
    payload: WitnessCreate,
    access: CaseAccess = Depends(require_case_operator),
    db: Session = Depends(get_db),
) -> WitnessRead:
    return witness_service.create_witness(db, access, payload)


@router.get("/cases/{case_id}/witnesses", response_model=list[WitnessRead])
def list_witnesses(
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> list[WitnessRead]:
    return witness_service.list_witnesses(db, access.case.id)


@router.get("/witnesses/{witness_id}", response_model=WitnessRead)
def get_witness(
    access: WitnessAccess = Depends(get_witness_access),
    db: Session = Depends(get_db),
) -> WitnessRead:
    return witness_service.to_read(db, access.witness)
