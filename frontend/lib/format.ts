export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red" | "gray";

const PROCESSING_LABELS: Record<string, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  uploaded: { label: "Audio uploaded", tone: "blue" },
  transcribing: { label: "Transcribing", tone: "amber" },
  transcription_failed: { label: "Transcription failed", tone: "red" },
  transcribed: { label: "Transcript ready", tone: "green" },
  analysing: { label: "Analysing", tone: "amber" },
  analysis_failed: { label: "Analysis failed", tone: "red" },
  analysed: { label: "Analysed", tone: "blue" },
  awaiting_clarification: { label: "Awaiting clarification", tone: "amber" },
  ready_for_generation: { label: "Ready for video", tone: "green" },
  generating: { label: "Generating video", tone: "amber" },
  generation_failed: { label: "Video generation failed", tone: "red" },
  completed: { label: "Completed", tone: "green" },
};

export function processingMeta(status: string): { label: string; tone: BadgeTone } {
  return PROCESSING_LABELS[status] ?? { label: status.replaceAll("_", " "), tone: "neutral" };
}

const GENERATION_LABELS: Record<string, { label: string; tone: BadgeTone }> = {
  queued: { label: "Queued", tone: "amber" },
  running: { label: "Generating", tone: "amber" },
  succeeded: { label: "Video ready", tone: "green" },
  failed: { label: "Generation failed", tone: "red" },
};

export function generationMeta(status: string): { label: string; tone: BadgeTone } {
  return GENERATION_LABELS[status] ?? { label: status.replaceAll("_", " "), tone: "neutral" };
}

const CERTAINTY_META: Record<string, { label: string; tone: BadgeTone }> = {
  explicit: { label: "Explicit", tone: "blue" },
  corroborated: { label: "Corroborated", tone: "green" },
  inferred: { label: "AI inference", tone: "amber" },
  uncertain: { label: "Uncertain", tone: "amber" },
  unknown: { label: "Unknown", tone: "gray" },
};

export function certaintyMeta(certainty: string): { label: string; tone: BadgeTone } {
  return CERTAINTY_META[certainty] ?? { label: certainty, tone: "neutral" };
}

const SOURCE_LABELS: Record<string, string> = {
  original_testimony: "Testimony",
  clarification_response: "Clarification answer",
  reference_image: "Reference image",
  reference_document: "Reference document",
  user_correction: "User correction",
  ai_interpretation: "AI interpretation",
};

export function sourceLabel(sourceType: string): string {
  return SOURCE_LABELS[sourceType] ?? sourceType.replaceAll("_", " ");
}

const UPDATE_STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending review", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "gray" },
  superseded: { label: "Superseded", tone: "gray" },
};

export function updateStatusMeta(status: string): { label: string; tone: BadgeTone } {
  return UPDATE_STATUS_META[status] ?? { label: humanize(status), tone: "neutral" };
}

export function humanize(value: string): string {
  return value.replaceAll("_", " ");
}

export function roleLabel(role: string | null | undefined): string {
  if (!role) return "No access";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function formatDateTime(value: string): string {
  const normalized = /Z$|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
