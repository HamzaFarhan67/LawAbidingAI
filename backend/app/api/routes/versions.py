"""Timeline version history. Readable by every case member."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.permissions import CaseAccess, get_case_access
from app.db.session import get_db
from app.schemas.approval import VersionDetailRead, VersionSummaryRead
from app.services import timeline_version_service

router = APIRouter(tags=["versions"])


@router.get(
    "/cases/{case_id}/timeline/versions", response_model=list[VersionSummaryRead]
)
def list_versions(
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> list[VersionSummaryRead]:
    return timeline_version_service.to_summaries(
        db, timeline_version_service.list_versions(db, access.case.id)
    )


@router.get(
    "/cases/{case_id}/timeline/versions/{version_id}", response_model=VersionDetailRead
)
def get_version(
    version_id: str,
    access: CaseAccess = Depends(get_case_access),
    db: Session = Depends(get_db),
) -> VersionDetailRead:
    version = timeline_version_service.get_version(db, access.case.id, version_id)
    return timeline_version_service.to_detail(db, version)
