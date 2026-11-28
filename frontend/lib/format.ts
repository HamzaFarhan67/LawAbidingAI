export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red" | "gray";

const PROCESSING_LABELS: Record<string, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  uploaded: { label: "Audio uploaded", tone: "blue" },
  transcribing: { label: "Transcribing", tone: "amber" },
  transcription_failed: { label: "Transcription failed", tone: "red" },
  transcribed: { label: "Transcript ready", tone: "green" },
  analysing: { label: "Analysing", tone: "amber" },
  analysis_failed: { label: "Analysis failed", tone: "red" },
  awaiting_clarification: { label: "Awaiting clarification", tone: "amber" },
  ready_for_generation: { label: "Ready for video", tone: "green" },
  generating: { label: "Generating video", tone: "amber" },
  generation_failed: { label: "Video generation failed", tone: "red" },
  completed: { label: "Completed", tone: "green" },
};

export function processingMeta(status: string): { label: string; tone: BadgeTone } {
  return PROCESSING_LABELS[status] ?? { label: status.replaceAll("_", " "), tone: "neutral" };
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
