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
