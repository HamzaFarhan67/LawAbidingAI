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
    PROPOSE_UPDATE = "propose_update"
