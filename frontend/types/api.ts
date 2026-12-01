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

export interface EventSummary {
  id: string;
  title: string;
  summary: string;
  actors: string[];
  objects: string[];
  action: string | null;
  chronology_index: number | null;
  approval_status: "proposed" | "approved" | "rejected";
  created_at: string;
}

export interface TimelineCase {
  id: string;
  title: string;
}

export interface TimelineVersion {
  number: number;
  approved_at: string | null;
}

export interface TimelineLane {
  witness_id: string;
  identifier: string;
  display_name: string | null;
}

export interface TimelineEvent {
  id: string;
  title: string;
  summary: string;
  actors: string[];
  objects: string[];
  action: string | null;
  temporal_data: Record<string, unknown>;
  location_data: Record<string, unknown>;
  chronology_index: number | null;
  approval_status: "proposed" | "approved" | "rejected";
}

export interface TimelineObservation {
  id: string;
  witness_id: string;
  witness_identifier: string;
  witness_display_name: string | null;
  testimony_id: string;
  description: string;
  excerpt: string;
  certainty: string;
  source_type: string;
  actors: string[];
  objects: string[];
  action: string | null;
  temporal_data: Record<string, unknown>;
  spatial_data: Record<string, unknown>;
}

export interface TimelineMedia {
  id: string;
  asset_type: string;
  filename: string;
  mime_type: string;
  presentation_approved: boolean;
  uploaded_at: string;
  content_url: string;
}

export interface TimelineConflict {
  id: string;
  conflict_type: string;
  description: string;
  status: string;
  approval_status: string;
  involved_observation_ids: string[];
  involved_witness_ids: string[];
  excerpts: Array<{
    observation_id?: string;
    witness_id?: string;
    witness_identifier?: string;
    excerpt?: string;
  }>;
}

export interface TimelineRelationship {
  id: string;
  source_event_id: string;
  target_event_id: string;
  relationship_type: string;
  match_class: string | null;
  confidence: string;
  explanation: string;
  approval_status: string;
}

export interface TimelineInference {
  id: string;
  kind: string;
  label: string;
  source_type: string;
  description: string;
  supporting_observation_ids: string[];
  assumptions: string[];
  confidence: string;
  approval_status: string;
}

export interface TimelineGroup {
  chronology_index: number | null;
  ordering: "established" | "uncertain";
  time_label: string;
  event: TimelineEvent;
  observations: TimelineObservation[];
  media: TimelineMedia[];
  conflicts: TimelineConflict[];
  relationships: TimelineRelationship[];
  inferences: TimelineInference[];
  has_video: boolean;
  has_conflict: boolean;
  corroborated: boolean;
  source_count: number;
  proposed: boolean;
}

export interface TimelineResponse {
  case: TimelineCase;
  version: TimelineVersion | null;
  proposed: boolean;
  view: string;
  lanes: TimelineLane[];
  groups: TimelineGroup[];
}

export interface ComparisonWitness {
  id: string;
  identifier: string;
  display_name: string | null;
}

export interface ComparisonCell {
  witness_id: string;
  witness_identifier: string;
  state: "observed" | "not_observed";
  observation_id: string | null;
  description: string | null;
  excerpt: string | null;
  certainty: string | null;
  source_type: string | null;
}

export interface ComparisonConflict {
  id: string;
  conflict_type: string;
  description: string;
  witness_ids: string[];
  excerpts: Array<{
    observation_id?: string;
    witness_id?: string;
    witness_identifier?: string;
    excerpt?: string;
  }>;
}

export interface ComparisonRow {
  event_id: string;
  title: string;
  summary: string;
  time_label: string;
  ordering: "established" | "uncertain";
  chronology_index: number | null;
  proposed: boolean;
  possible_match: boolean;
  possible_match_event_id: string | null;
  observations: ComparisonCell[];
  conflicts: ComparisonConflict[];
  corroborated: boolean;
  inferences: Array<{
    id: string;
    label: string;
    description: string;
    confidence: string;
    supporting_observation_ids: string[];
  }>;
}

export interface ComparisonResponse {
  case_id: string;
  case_title: string;
  witnesses: ComparisonWitness[];
  rows: ComparisonRow[];
  include_proposed: boolean;
}
