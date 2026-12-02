"""Import every model so Alembic and metadata creation see the full schema."""

from app.models.analysis import TestimonyAnalysisRecord
from app.models.audit import AuditLog
from app.models.case import Case, CaseMembership
from app.models.clarification import ClarificationAnswer, ClarificationQuestion
from app.models.event import Conflict, Event, EventRelationship, Observation
from app.models.inference import Inference
from app.models.job import ProcessingJob
from app.models.media_asset import MediaAsset
from app.models.scene import SceneSpecificationRecord
from app.models.testimony import Testimony, TranscriptVersion
from app.models.timeline import TimelineUpdate, TimelineVersion
from app.models.user import User
from app.models.video import VideoGeneration
from app.models.witness import Witness

__all__ = [
    "AuditLog",
    "Case",
    "CaseMembership",
    "ClarificationAnswer",
    "ClarificationQuestion",
    "Conflict",
    "Event",
    "EventRelationship",
    "Inference",
    "MediaAsset",
    "Observation",
    "ProcessingJob",
    "SceneSpecificationRecord",
    "Testimony",
    "TestimonyAnalysisRecord",
    "TimelineUpdate",
    "TimelineVersion",
    "TranscriptVersion",
    "User",
    "VideoGeneration",
    "Witness",
]
