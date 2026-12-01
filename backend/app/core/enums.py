"""Domain vocabulary shared by models, schemas and services."""

from enum import StrEnum


class Role(StrEnum):
    OPERATOR = "operator"
    JUDGE = "judge"
    LAWYER = "lawyer"
    JURY = "jury"
    VIEWER = "viewer"


class CaseStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"


class TranscriptStatus(StrEnum):
    PENDING = "pending"
    AVAILABLE = "available"
    FAILED = "failed"


class ProcessingStatus(StrEnum):
    DRAFT = "draft"
    UPLOADED = "uploaded"
    TRANSCRIBING = "transcribing"
    TRANSCRIPTION_FAILED = "transcription_failed"
    TRANSCRIBED = "transcribed"
    ANALYSING = "analysing"
    ANALYSIS_FAILED = "analysis_failed"
    ANALYSED = "analysed"
    AWAITING_CLARIFICATION = "awaiting_clarification"
    READY_FOR_GENERATION = "ready_for_generation"
    GENERATING = "generating"
    GENERATION_FAILED = "generation_failed"
    COMPLETED = "completed"


class AssetType(StrEnum):
    AUDIO = "audio"
    REFERENCE_IMAGE = "reference_image"
    DOCUMENT = "document"
    GENERATED_VIDEO = "generated_video"
    TRANSCRIPT_EXPORT = "transcript_export"
    OTHER = "other"


class AssetSourceType(StrEnum):
    WITNESS_RECORDING = "witness_recording"
    OPERATOR_UPLOAD = "operator_upload"
    REFERENCE = "reference"
    SYSTEM_GENERATED = "system_generated"


class JobStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class JobType(StrEnum):
    TRANSCRIBE = "transcribe"
    ANALYSE = "analyse"
    GENERATE_VIDEO = "generate_video"
    EXTRACT_EVENTS = "extract_events"
    CORRELATE_EVENTS = "correlate_events"
    PROPOSE_UPDATE = "propose_update"


class SourceType(StrEnum):
    ORIGINAL_TESTIMONY = "original_testimony"
    CLARIFICATION_RESPONSE = "clarification_response"
    REFERENCE_IMAGE = "reference_image"
    REFERENCE_DOCUMENT = "reference_document"
    USER_CORRECTION = "user_correction"
    AI_INTERPRETATION = "ai_interpretation"


class Certainty(StrEnum):
    EXPLICIT = "explicit"
    CORROBORATED = "corroborated"
    INFERRED = "inferred"
    UNCERTAIN = "uncertain"
    UNKNOWN = "unknown"


class ImageUsageRole(StrEnum):
    ENVIRONMENT_REFERENCE = "environment_reference"
    EVIDENCE_REFERENCE = "evidence_reference"
    CONTEXT_REFERENCE = "context_reference"


class QuestionStatus(StrEnum):
    PENDING = "pending"
    ANSWERED = "answered"
    FILTERED = "filtered"


class AnswerKind(StrEnum):
    ANSWERED = "answered"
    UNKNOWN = "unknown"


class VideoGenerationStatus(StrEnum):
    QUEUED = "queued"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class ApprovalStatus(StrEnum):
    PROPOSED = "proposed"
    APPROVED = "approved"
    REJECTED = "rejected"


class TimelineUpdateStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SUPERSEDED = "superseded"


class RelationshipType(StrEnum):
    BEFORE = "before"
    AFTER = "after"
    DURING = "during"
    OVERLAPS = "overlaps"
    POSSIBLY_SAME_EVENT = "possibly_same_event"
    RELATED_TO = "related_to"
    CONFLICTS_WITH = "conflicts_with"


class ConflictType(StrEnum):
    ACTION_CONFLICT = "action_conflict"
    IDENTITY_CONFLICT = "identity_conflict"
    APPEARANCE_CONFLICT = "appearance_conflict"
    OBJECT_CONFLICT = "object_conflict"
    LOCATION_CONFLICT = "location_conflict"
    DIRECTION_CONFLICT = "direction_conflict"
    TIMELINE_CONFLICT = "timeline_conflict"
    SPATIAL_CONFLICT = "spatial_conflict"
    SEQUENCE_CONFLICT = "sequence_conflict"
    DESCRIPTION_CONFLICT = "description_conflict"
    OBSERVATION_GAP = "observation_gap"


class ConflictStatus(StrEnum):
    DETECTED = "detected"
    OPERATOR_REVIEWED = "operator_reviewed"
    LINKED_TO_EVENT = "linked_to_event"
    DISMISSED = "dismissed"
    UNRESOLVED = "unresolved"
