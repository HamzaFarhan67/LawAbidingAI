"""Import every model so Alembic and metadata creation see the full schema."""

from app.models.audit import AuditLog
from app.models.case import Case, CaseMembership
from app.models.job import ProcessingJob
from app.models.media_asset import MediaAsset
from app.models.testimony import Testimony, TranscriptVersion
from app.models.user import User
from app.models.witness import Witness

__all__ = [
    "AuditLog",
    "Case",
    "CaseMembership",
    "MediaAsset",
    "ProcessingJob",
    "Testimony",
    "TranscriptVersion",
    "User",
    "Witness",
]
