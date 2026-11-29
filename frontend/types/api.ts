export type Role = "operator" | "judge" | "lawyer" | "jury" | "viewer";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface CaseSummary {
  id: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
  witness_count: number;
  testimony_count: number;
  role: Role | null;
}

export interface Witness {
  id: string;
  case_id: string;
  identifier: string;
  display_name: string | null;
  created_at: string;
  testimony_count: number;
}

export interface TranscriptVersion {
  id: string;
  version: number;
  text: string;
  is_original: boolean;
  created_at: string;
}

export interface Testimony {
  id: string;
  case_id: string;
  witness_id: string;
  witness_identifier: string | null;
  original_audio_asset_id: string | null;
  transcript_status: string;
  transcript_version: number;
  processing_status: string;
  scenario_key?: string | null;
  submitted_at: string;
  created_at: string;
  updated_at: string;
  error_message: string | null;
  transcript: string | null;
  original_transcript: string | null;
  effective_transcript: string | null;
  transcript_versions?: TranscriptVersion[];
}

export interface MediaAsset {
  id: string;
  case_id: string;
  witness_id: string | null;
  testimony_id: string | null;
  asset_type: string;
  source_type: string;
  filename: string;
  mime_type: string;
  file_size: number;
  sha256: string;
  asset_metadata: Record<string, unknown>;
  presentation_approved: boolean;
  uploaded_at: string;
  content_url: string;
}

export interface ApiErrorBody {
  detail?: {
    code?: string;
    message?: string;
    field?: string | null;
  };
}

export type SourceType =
  | "original_testimony"
  | "clarification_response"
  | "reference_image"
  | "reference_document"
  | "user_correction"
  | "ai_interpretation";

export type Certainty =
  | "explicit"
  | "corroborated"
  | "inferred"
  | "uncertain"
  | "unknown";

export interface SceneAttribute {
  value: string;
  source_type: SourceType;
  certainty: Certainty;
  excerpt?: string | null;
  explanation?: string | null;
}

export interface SceneEntity {
  kind: string;
  label: SceneAttribute;
  attributes: SceneAttribute[];
}

export interface MissingInformation {
  key: string;
  description: string;
  required_for_scene: boolean;
}

export interface TestimonyAnalysis {
  scene_ready: boolean;
  entities: SceneEntity[];
  spatial_relationships: SceneAttribute[];
  actions: SceneAttribute[];
  temporal_references: SceneAttribute[];
  witness_viewpoint: SceneAttribute | null;
  uncertainties: SceneAttribute[];
  missing_information: MissingInformation[];
}

export interface ImageAnalysis {
  visible: SceneAttribute[];
  interpretations: SceneAttribute[];
  notes: string[];
}

export interface ImageAnalysisRead {
  asset_id: string;
  usage_role: string;
  filename: string | null;
  analysis: ImageAnalysis;
}

export interface AnalysisResult {
  id: string;
  testimony_id: string;
  scene_ready: boolean;
  analysis: TestimonyAnalysis;
  image_analyses: ImageAnalysisRead[];
  provider_metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProcessingJob {
  id: string;
  testimony_id: string | null;
  job_type: string;
  status: string;
  attempts: number;
  max_attempts: number;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface ClarificationAnswer {
  id: string;
  question_id: string;
  answer_text: string;
  answer_kind: "answered" | "unknown";
  created_at: string;
}

export interface ClarificationQuestion {
  id: string;
  sequence: number;
  key: string;
  text: string;
  status: "pending" | "answered" | "filtered";
  answer: ClarificationAnswer | null;
}

export interface ClarificationState {
  testimony_id: string;
  status: string;
  answered_count: number;
  total_count: number;
  current_question: ClarificationQuestion | null;
  questions: ClarificationQuestion[];
}

export interface SceneSpecification {
  title: string;
  summary: string;
  setting: SceneAttribute;
  entities: SceneEntity[];
  actions: SceneAttribute[];
  temporal: SceneAttribute[];
  spatial: SceneAttribute[];
  uncertainties: SceneAttribute[];
  clarifications: SceneAttribute[];
  notes: string[];
}

export interface SceneSpecificationRecord {
  id: string;
  testimony_id: string;
  version: number;
  specification: SceneSpecification;
  source_references: Record<string, unknown>[];
  provider_metadata: Record<string, unknown>;
  created_at: string;
}

export interface VideoGeneration {
  id: string;
  testimony_id: string;
  scene_specification_id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  attempts: number;
  max_attempts: number;
  provider: string;
  model: string;
  parameters: Record<string, unknown>;
  provider_job_id: string | null;
  error_message: string | null;
  output_asset_id: string | null;
  job_id: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  content_url: string | null;
}
