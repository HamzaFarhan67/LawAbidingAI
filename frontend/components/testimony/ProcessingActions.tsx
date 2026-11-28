"use client";

import { useState } from "react";

import { Button, ErrorNote } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import type { ProcessingJob, Testimony } from "@/types/api";

const ACTIVE = new Set([
  "transcribing",
  "analysing",
  "awaiting_clarification",
  "ready_for_generation",
  "generating",
]);

export function ProcessingActions({
  testimony,
  token,
  isOperator,
  hasAnalysis,
  hasSceneSpec,
  clarificationPending,
  onChanged,
}: {
  testimony: Testimony;
  token: string;
  isOperator: boolean;
  hasAnalysis: boolean;
  hasSceneSpec: boolean;
  clarificationPending: boolean;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOperator) return null;

  const status = testimony.processing_status;
  const active = ACTIVE.has(status) && status !== "awaiting_clarification";
  const hasTranscript = Boolean(
    testimony.effective_transcript ?? testimony.transcript,
  );
  const canTranscribe = !hasTranscript && Boolean(testimony.original_audio_asset_id);
  const canAnalyse = hasTranscript && !active;

  async function run(path: string, label: string) {
    setBusy(label);
    setError(null);
    try {
      await apiFetch<ProcessingJob>(path, { method: "POST", token });
      await onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The request failed.");
    } finally {
      setBusy(null);
    }
  }

  if (!canTranscribe && !canAnalyse) {
    if (!hasTranscript && !testimony.original_audio_asset_id) {
      return (
        <p className="text-xs leading-5 text-slate-500">
          Add an audio recording or a transcript before processing can start.
        </p>
      );
    }
    return null;
  }

  return (
    <div className="space-y-3">
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="flex flex-wrap gap-2">
        {canTranscribe ? (
          <Button
            onClick={() => run(`/testimonies/${testimony.id}/transcribe`, "transcribe")}
            disabled={busy !== null}
          >
            {busy === "transcribe" ? "Starting…" : "Transcribe recording"}
          </Button>
        ) : null}
        {canAnalyse ? (
          <Button
            onClick={() => run(`/testimonies/${testimony.id}/analyse`, "analyse")}
            disabled={busy !== null || clarificationPending}
          >
            {busy === "analyse"
              ? "Starting…"
              : hasAnalysis
                ? "Re-run analysis"
                : "Analyse testimony"}
          </Button>
        ) : null}
      </div>
      <p className="text-xs leading-5 text-slate-500">
        {clarificationPending
          ? "Answer the scene question before rebuilding the scene specification."
          : hasSceneSpec
            ? "Processing uses mock providers by default and never modifies the original transcript."
            : "Analysis extracts scene information and may ask a few neutral scene questions."}
      </p>
    </div>
  );
}
