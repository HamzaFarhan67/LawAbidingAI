"""Testimony and transcript routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.permissions import (
    CaseAccess,
    TestimonyAccess,
    WitnessAccess,
    ensure_case_operator,
    get_case_access,
    get_testimony_access,
    get_witness_access,
)
from app.db.session import get_db
from app.schemas.testimony import (
    TestimonyCreate,
    TestimonyDetail,
    TestimonyRead,
    TranscriptCorrectionCreate,
    TranscriptVersionRead,
)
from app.services import testimony_service

router = APIRouter(tags=["testimonies"])


@router.post(
    "/witnesses/{witness_id}/testimonies",
    response_model=TestimonyDetail,
    status_code=201,
)
def create_testimony(
    payload: TestimonyCreate,
    access: WitnessAccess = Depends(get_witness_access),
    db: Session = Depends(get_db),
) -> TestimonyDetail:
    ensure_case_operator(access.case_access)
    return testimony_service.create_testimony(db, access, payload)


@router.get("/witnesses/{witness_id}/testimonies", response_model=list[TestimonyRead])
def list_testimonies_for_witness(
    access: WitnessAccess = Depends(get_witness_access),
    db: Session = Depends(get_db),
) -> list[TestimonyRead]:
    return testimony_service.list_for_witness(db, access.witness.id)


@router.get("/cases/{case_id}/testimonies", response_model=list[TestimonyRead])
def list_testimonies_for_case(
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> list[TestimonyRead]:
    return testimony_service.list_for_case(db, access.case.id)


@router.get("/testimonies/{testimony_id}", response_model=TestimonyDetail)
def get_testimony(
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> TestimonyDetail:
    return testimony_service.to_detail(access.testimony)


@router.post(
    "/testimonies/{testimony_id}/transcript-corrections",
    response_model=TranscriptVersionRead,
    status_code=201,
)
def add_transcript_correction(
    payload: TranscriptCorrectionCreate,
    access: TestimonyAccess = Depends(get_testimony_access),
    db: Session = Depends(get_db),
) -> TranscriptVersionRead:
    ensure_case_operator(access.case_access)
    return testimony_service.add_correction(db, access, payload)
