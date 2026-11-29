"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  AuthenticatedImage,
  AuthenticatedVideo,
} from "@/components/media/AuthenticatedMedia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Notice,
  Spinner,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, generationMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  ClarificationState,
  MediaAsset,
  SceneSpecificationRecord,
  Testimony,
  VideoGeneration,
} from "@/types/api";

async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 404) return null;
    throw caught;
  }
}

export default function VideoPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [scene, setScene] = useState<SceneSpecificationRecord | null>(null);
  const [generations, setGenerations] = useState<VideoGeneration[]>([]);
  const [clarification, setClarification] = useState<ClarificationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isOperator = caseItem?.role === "operator";
  const current =
    scene === null
      ? null
      : (generations.find((item) => item.scene_specification_id === scene.id) ?? null);

  const load = useCallback(async () => {
    if (!session) return;
    const [
      loadedCase,
      loadedTestimony,
      loadedMedia,
      loadedScene,
      loadedGenerations,
      loadedClarification,
    ] = await Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
      apiFetch<MediaAsset[]>(`/testimonies/${testimonyId}/media`, {
        token: session.token,
      }),
      optional(
        apiFetch<SceneSpecificationRecord>(
          `/testimonies/${testimonyId}/scene-specifications/latest`,
          { token: session.token },
        ),
      ),
      apiFetch<VideoGeneration[]>(`/testimonies/${testimonyId}/video-generations`, {
        token: session.token,
      }),
      optional(
        apiFetch<ClarificationState>(`/testimonies/${testimonyId}/clarification`, {
          token: session.token,
        }),
      ),
    ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setMedia(loadedMedia);
    setScene(loadedScene);
    setGenerations(loadedGenerations);
    setClarification(loadedClarification);
  }, [caseId, testimonyId, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the video.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  const activeStatus = current?.status;
  useEffect(() => {
    if (!activeStatus || !["queued", "running"].includes(activeStatus)) return;
    const timer = setInterval(() => {
      void load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(timer);
  }, [activeStatus, load]);

  async function generate() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<VideoGeneration>(`/testimonies/${testimonyId}/generate-video`, {
        method: "POST",
        token: session.token,
      });
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start generation.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading video" />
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

  const images = media.filter((asset) => asset.asset_type === "reference_image");
  const answered = clarification?.questions.filter((item) => item.answer) ?? [];
  const earlier = generations.filter(
    (item) =>
      item.status === "succeeded" && item.id !== current?.id && item.content_url,
  );
  const status = current ? generationMeta(current.status) : null;
  const witness = testimony.witness_identifier ?? "Witness";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cases/${caseId}/testimonies/${testimony.id}`}
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← {caseItem?.title ?? "Case"} · {witness} testimony
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Illustrative video
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              One short clip generated from this witness&apos;s scene specification.
            </p>
          </div>
          {status ? <Badge tone={status.tone}>{status.label}</Badge> : null}
        </div>
      </div>

      <Card className="border-blue-200 bg-blue-50/50 p-4">
        <p className="text-sm font-semibold text-slate-900">
          Illustrative visualisation generated from Witness {witness}&apos;s account.
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          This is not actual footage, a recording, or a reconstruction of the incident.
          Uncertain and unknown details are represented neutrally.
        </p>
      </Card>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {!scene ? (
        <EmptyState
          title="Build a scene specification first"
          description="Video generation uses the witness's validated scene specification. Analyse the testimony, answer any scene questions, and build the scene specification."
          action={
            <Link
              href={`/cases/${caseId}/testimonies/${testimony.id}`}
              className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Open testimony
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Clip
                </h2>
                <span className="text-xs text-slate-400">
                  Scene specification v{scene.version}
                </span>
              </div>

              {current?.status === "succeeded" && current.content_url && session ? (
                <div className="mt-3 space-y-3">
                  <AuthenticatedVideo
                    contentUrl={current.content_url}
                    token={session.token}
                  />
                  <p className="text-xs leading-5 text-slate-500">
                    Illustrative visualisation generated from Witness {witness}&apos;s
                    account. Source material is listed alongside.
                  </p>
                </div>
              ) : current?.status === "failed" ? (
                <div className="mt-3">
                  <ErrorNote>
                    {current.error_message ??
                      "Video generation failed. You can retry from the panel below."}
                  </ErrorNote>
                </div>
              ) : current?.status === "queued" || current?.status === "running" ? (
                <div className="mt-6 space-y-3 py-8 text-center">
                  <Spinner label="Generating illustrative video" />
                  <p className="text-xs text-slate-500">
                    This can take a few seconds. The page updates automatically.
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  No video generated yet for this scene specification.
                  {generations.length > 0
                    ? " Earlier clips for previous scene versions are listed below."
                    : ""}
                </p>
              )}
            </Card>

            {isOperator ? (
              <Card className="p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Generation
                </h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Status</dt>
                    <dd className="mt-0.5 text-slate-800">
                      {current?.status ?? "Not requested"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Attempts</dt>
                    <dd className="mt-0.5 text-slate-800">
                      {current ? `${current.attempts} / ${current.max_attempts}` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Provider</dt>
                    <dd className="mt-0.5 text-slate-800">{current?.provider ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Model</dt>
                    <dd className="mt-0.5 text-slate-800">{current?.model || "—"}</dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {!current || current.status === "failed" ? (
                    <Button
                      onClick={() => void generate()}
                      disabled={
                        busy ||
                        (current !== null && current.attempts >= current.max_attempts)
                      }
                    >
                      {busy
                        ? "Starting…"
                        : current?.status === "failed"
                          ? "Retry generation"
                          : "Generate video"}
                    </Button>
                  ) : current.status === "succeeded" ? (
                    <p className="text-xs leading-5 text-slate-500">
                      A clip already exists for scene specification v{scene.version}. Build a
                      new scene specification version to generate another.
                    </p>
                  ) : (
                    <p className="text-xs leading-5 text-slate-500">
                      Generation is in progress. This page updates automatically.
                    </p>
                  )}
                  {current &&
                  current.attempts >= current.max_attempts &&
                  current.status === "failed" ? (
                    <span className="text-xs text-red-700">
                      Retry limit reached for this scene specification.
                    </span>
                  ) : null}
                </div>
              </Card>
            ) : (
              <Notice>Only a case operator can generate or retry a video.</Notice>
            )}

            {earlier.length > 0 ? (
              <Card className="p-5">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Earlier videos ({earlier.length})
                </h2>
                <div className="mt-3 space-y-4">
                  {earlier.map((generation) => (
                    <div key={generation.id} className="space-y-2">
                      {session && generation.content_url ? (
                        <AuthenticatedVideo
                          contentUrl={generation.content_url}
                          token={session.token}
                        />
                      ) : null}
                      <p className="text-xs text-slate-500">
                        {formatDateTime(generation.created_at)} ·{" "}
                        {String(
                          generation.parameters.scene_specification_version ?? "scene version",
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>

          <aside className="space-y-4">
            <Card className="p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Sources
              </h2>
              <Link
                href={`/cases/${caseId}/testimonies/${testimony.id}`}
                className="mt-2 inline-block text-xs font-medium text-slate-700 underline underline-offset-2"
              >
                Open testimony, transcript and scene specification
              </Link>

              <div className="mt-3 space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">Transcript excerpt</h3>
                <p className="line-clamp-5 text-xs leading-5 text-slate-600">
                  {testimony.effective_transcript ?? "No transcript."}
                </p>
              </div>

              <div className="mt-3 space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Clarification answers
                </h3>
                {answered.length === 0 ? (
                  <p className="text-xs text-slate-500">No clarification answers.</p>
                ) : (
                  <ul className="space-y-2">
                    {answered.map((question) => (
                      <li key={question.id} className="text-xs leading-5 text-slate-600">
                        <span className="font-medium text-slate-800">{question.text}</span>
                        <br />“{question.answer?.answer_text}”
                        {question.answer?.answer_kind === "unknown" ? (
                          <span className="ml-1 text-slate-400">(unknown)</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-3 space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">Reference images</h3>
                {images.length === 0 || !session ? (
                  <p className="text-xs text-slate-500">No reference images used.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {images.map((asset) => (
                      <AuthenticatedImage
                        key={asset.id}
                        contentUrl={asset.content_url}
                        token={session.token}
                        alt={asset.filename}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-3 space-y-1">
                <h3 className="text-xs font-semibold text-slate-700">Scene specification</h3>
                <p className="text-xs leading-5 text-slate-600">
                  v{scene.version} · {scene.specification.title}
                </p>
                <p className="line-clamp-4 text-xs leading-5 text-slate-500">
                  {scene.specification.summary}
                </p>
              </div>
            </Card>

            <Notice>
              Generated clips are illustrative visualisations of one witness&apos;s account.
              They are not evidence of what happened.
            </Notice>
          </aside>
        </div>
      )}
    </div>
  );
}
