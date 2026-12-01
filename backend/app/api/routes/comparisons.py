"""Witness comparison endpoint."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.permissions import CaseAccess, get_case_access
from app.db.session import get_db
from app.schemas.comparison import ComparisonResponse
from app.services import comparison_service

router = APIRouter(tags=["comparisons"])


@router.get("/cases/{case_id}/comparisons", response_model=ComparisonResponse)
def compare_witnesses(
    witness_ids: str = Query(default=""),
    include_proposed: bool = Query(default=False),
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> ComparisonResponse:
    parsed = [item.strip() for item in witness_ids.split(",") if item.strip()]
    return comparison_service.build_comparison(
        db,
        access,
        witness_ids=parsed,
        include_proposed=include_proposed,
    )
