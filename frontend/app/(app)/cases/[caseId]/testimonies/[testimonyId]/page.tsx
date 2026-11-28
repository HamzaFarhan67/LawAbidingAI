"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import {
  AuthenticatedAudio,
  AuthenticatedImage,
} from "@/components/media/AuthenticatedMedia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatBytes, formatDateTime, processingMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  MediaAsset,
  Testimony,
  TranscriptVersion,
} from "@/types/api";

export default function TestimonyPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [correction, setCorrection] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  const isOperator = caseItem?.role === "operator";

  const load = useCallback(async () => {
    if (!session) return;
    const [loadedCase, loadedTestimony, loadedMedia] = await Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
      apiFetch<MediaAsset[]>(`/testimonies/${testimonyId}/media`, {
        token: session.token,
      }),
    ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setMedia(loadedMedia);
  }, [caseId, testimonyId, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    // Defer to a microtask so the initial fetch does not synchronously cascade renders.
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError ? caught.message : "Could not load the testimony.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  async function handleCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !testimony || !correction.trim()) return;
    setSavingCorrection(true);
    setError(null);
    try {
      await apiFetch<TranscriptVersion>(
        `/testimonies/${testimony.id}/transcript-corrections`,
        {
          method: "POST",
          token: session.token,
          body: { text: correction.trim() },
        },
      );
      setCorrection("");
      await load();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not save the correction.",
      );
    } finally {
      setSavingCorrection(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading testimony" />
      </div>
    );
  }

  if (!testimony) {
    return (
      <div className="space-y-4">
        <ErrorNote>{error ?? "Testimony not found."}</ErrorNote>
        <Link
          href={`/cases/${caseId}`}
          className="text-sm text-slate-600 underline underline-offset-2"
        >
          Back to the case
        </Link>
      </div>
    );
  }

  const status = processingMeta(testimony.processing_status);
  const versions = testimony.transcript_versions ?? [];
  const effective = testimony.effective_transcript ?? testimony.transcript ?? "";
  const original = testimony.original_transcript ?? testimony.transcript ?? "";
  const hasCorrections = versions.length > 1;
  const audioAssets = media.filter((asset) => asset.asset_type === "audio");
  const imageAssets = media.filter((asset) => asset.asset_type === "reference_image");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cases/${caseId}`}
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← {caseItem?.title ?? "Case"}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              {testimony.witness_identifier ?? "Witness"} testimony
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Submitted {formatDateTime(testimony.submitted_at)}
            </p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Transcript
              </h2>
              <span className="font-mono text-xs text-slate-400">
                v{testimony.transcript_version}
              </span>
            </div>

            {effective ? (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-800">
                {effective}
              </p>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No transcript yet. The original audio is stored below.
              </p>
            )}

            {hasCorrections ? (
              <details className="mt-4 rounded-md border border-stone-200 bg-stone-50 px-3 py-2">
                <summary className="cursor-pointer text-xs font-medium text-slate-700">
                  Original transcript (v1, unchanged)
                </summary>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {original}
                </p>
              </details>
            ) : null}

            {versions.length > 1 ? (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-medium text-slate-600">
                  Version history ({versions.length})
                </summary>
                <ol className="mt-2 space-y-2">
                  {versions.map((version) => (
                    <li
                      key={version.id}
                      className="rounded-md border border-stone-200 px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-500">
                          v{version.version}
                          {version.is_original ? " · original" : " · correction"}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(version.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">
                        {version.text}
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </Card>

          {isOperator ? (
            <Card className="p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Add a correction
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Corrections are appended as a new version. The original transcript is never
                replaced.
              </p>
              <form className="mt-4 space-y-3" onSubmit={handleCorrection}>
                <Field
                  label={`Correction text (v${testimony.transcript_version + 1})`}
                  htmlFor="correction"
                >
                  <textarea
                    id="correction"
                    className={`${inputClass} min-h-32`}
                    maxLength={100_000}
                    value={correction}
                    onChange={(event) => setCorrection(event.target.value)}
                    placeholder="Corrected transcript…"
                  />
                </Field>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingCorrection || !correction.trim()}
                  >
                    {savingCorrection ? "Saving…" : "Save correction"}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Original audio
            </h2>
            {audioAssets.length === 0 || !session ? (
              <p className="mt-2 text-xs leading-5 text-slate-500">
                No audio attached. A transcript-only testimony is supported.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {audioAssets.map((asset) => (
                  <AuthenticatedAudio
                    key={asset.id}
                    contentUrl={asset.content_url}
                    token={session.token}
                    filename={`${asset.filename} · ${formatBytes(asset.file_size)}`}
                  />
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Reference images
              </h2>
              <span className="text-xs text-slate-400">{imageAssets.length}</span>
            </div>
            {imageAssets.length === 0 || !session ? (
              <p className="mt-2 text-xs leading-5 text-slate-500">
                No reference images attached yet.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {imageAssets.map((asset) => (
                  <AuthenticatedImage
                    key={asset.id}
                    contentUrl={asset.content_url}
                    token={session.token}
                    alt={asset.filename}
                  />
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Record
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Witness</dt>
                <dd className="font-mono text-slate-800">
                  {testimony.witness_identifier ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Transcript</dt>
                <dd className="text-slate-800">
                  {testimony.transcript_status}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Versions</dt>
                <dd className="text-slate-800">{testimony.transcript_version}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Media assets</dt>
                <dd className="text-slate-800">{media.length}</dd>
              </div>
            </dl>
          </Card>

          <Notice>
            Audio and transcript versions are preserved. Nothing on this page replaces the
            original record.
          </Notice>
        </aside>
      </div>

      {media.length === 0 ? (
        <EmptyState
          title="No supporting material"
          description="Reference images can be attached in Phase 2 alongside scene analysis."
        />
      ) : null}
    </div>
  );
}
