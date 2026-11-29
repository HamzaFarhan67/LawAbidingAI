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
