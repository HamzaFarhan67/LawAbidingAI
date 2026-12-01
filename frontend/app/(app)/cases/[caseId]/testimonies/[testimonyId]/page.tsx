"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AuthenticatedAudio } from "@/components/media/AuthenticatedMedia";
import { AddTestimonyDrawer } from "@/components/testimony/AddTestimonyDrawer";
import { ClarificationPanel } from "@/components/testimony/ClarificationPanel";
import { ExtractEvents } from "@/components/testimony/ExtractEvents";
import { ProcessingActions } from "@/components/testimony/ProcessingActions";
import { ReferenceImages } from "@/components/testimony/ReferenceImages";
import { ApiError, apiFetch } from "@/lib/api";
import { formatBytes, formatDateTime, humanize, processingMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  AnalysisResult,
  CaseSummary,
  ClarificationState,
  MediaAsset,
  ProcessingJob,
  SceneSpecificationRecord,
  Testimony,
  TranscriptVersion,
  Witness,
} from "@/types/api";

async function optional<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 404) return null;
    throw caught;
  }
}

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

function testimonyRef(id: string): string {
  return `T-${id.slice(0, 3).toUpperCase()}`;
}

const STEPS = [
  { label: "Collect Statement", caption: "Step 01" },
  { label: "Refine Narrative", caption: "Active Review" },
  { label: "Finalise Account", caption: "Pending" },
  { label: "Generate Visual POV", caption: "Output" },
];

export default function TestimonyPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();
  const router = useRouter();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [clarification, setClarification] = useState<ClarificationState | null>(null);
  const [scenes, setScenes] = useState<SceneSpecificationRecord[]>([]);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [caseTestimonies, setCaseTestimonies] = useState<Testimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [correction, setCorrection] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [activeTab, setActiveTab] = useState<"original" | "refined">("refined");
  const [showAddTestimony, setShowAddTestimony] = useState(false);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [sceneBusy, setSceneBusy] = useState(false);

  const isOperator = caseItem?.role === "operator";

  const load = useCallback(async () => {
    if (!session) return;
    const [
      loadedCase,
      loadedTestimony,
      loadedMedia,
      loadedAnalysis,
      loadedClarification,
      loadedScenes,
      loadedWitnesses,
      loadedTestimonies,
    ] = await Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
      apiFetch<MediaAsset[]>(`/testimonies/${testimonyId}/media`, { token: session.token }),
      optional(apiFetch<AnalysisResult>(`/testimonies/${testimonyId}/analysis`, { token: session.token })),
      optional(apiFetch<ClarificationState>(`/testimonies/${testimonyId}/clarification`, { token: session.token })),
      optional(apiFetch<SceneSpecificationRecord[]>(`/testimonies/${testimonyId}/scene-specifications`, { token: session.token })),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
      apiFetch<Testimony[]>(`/cases/${caseId}/testimonies`, { token: session.token }),
    ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setMedia(loadedMedia);
    setAnalysisResult(loadedAnalysis);
    setClarification(loadedClarification);
    setScenes(loadedScenes ?? []);
    setWitnesses(loadedWitnesses);
    setCaseTestimonies(loadedTestimonies);
  }, [caseId, testimonyId, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the testimony.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  const processingStatus = testimony?.processing_status;
  useEffect(() => {
    if (!processingStatus || !["transcribing", "analysing", "generating"].includes(processingStatus)) {
      return;
    }
    const timer = setInterval(() => {
      void load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(timer);
  }, [processingStatus, load]);

  async function handleCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !testimony || !correction.trim()) return;
    setSavingCorrection(true);
    setError(null);
    try {
      await apiFetch<TranscriptVersion>(`/testimonies/${testimony.id}/transcript-corrections`, {
        method: "POST",
        token: session.token,
        body: { text: correction.trim() },
      });
      setCorrection("");
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the correction.");
    } finally {
      setSavingCorrection(false);
    }
  }

  async function runAnalysis() {
    if (!session || !testimony) return;
    setAnalysisBusy(true);
    setError(null);
    try {
      await apiFetch<ProcessingJob>(`/testimonies/${testimony.id}/analyse`, {
        method: "POST",
        token: session.token,
      });
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start analysis.");
    } finally {
      setAnalysisBusy(false);
    }
  }

  async function buildScene() {
    if (!session || !testimony) return;
    setSceneBusy(true);
    setError(null);
    try {
      await apiFetch<SceneSpecificationRecord>(
        `/testimonies/${testimony.id}/scene-specifications`,
        { method: "POST", token: session.token },
      );
      await load();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not build the scene specification.",
      );
    } finally {
      setSceneBusy(false);
    }
  }

  if (loading) {
    return <div className="w-full px-8 py-16 text-sm text-saddle">Loading testimony workspace…</div>;
  }

  if (!testimony) {
    return (
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error ?? "Testimony not found."}
        </div>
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
  const scene = scenes[0] ?? null;
  const clarificationPending = clarification?.current_question != null;
  const witnessById = new Map(witnesses.map((item) => [item.id, item]));
  const currentWitness = witnessById.get(testimony.witness_id);
  const currentName = currentWitness?.display_name || testimony.witness_identifier || "Witness";
  const latestClarification = clarification?.questions.find((question) => question.answer);
  const displayText = activeTab === "original" ? original : effective;
  const hasTranscript = Boolean(effective);
  const processingActive = ["transcribing", "analysing", "generating"].includes(
    testimony.processing_status,
  );
  const canRunAnalysis =
    Boolean(isOperator) && hasTranscript && !clarificationPending && !processingActive;

  const done = [true, Boolean(effective), Boolean(scene), testimony.processing_status === "completed"];
  const currentStep = done.findIndex((value) => !value) === -1 ? 3 : done.findIndex((value) => !value);

  return (
    <div className="flex flex-col">
      <section className="flex w-full flex-col gap-6 bg-parchment px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-1 text-[12px] uppercase tracking-wider text-secondary">
            <Link href="/cases" className="cursor-pointer transition-colors hover:text-primary">
              Workspace
            </Link>
            <span className="text-outline-variant">/</span>
            <Link href={`/cases/${caseId}`} className="cursor-pointer text-tertiary transition-colors hover:text-primary">
              {caseRef(caseId)}
            </Link>
            <span className="text-outline-variant">/</span>
            <span className="font-semibold text-primary">Testimonies</span>
          </div>
          <div className="flex items-center gap-4">
          </div>
        </div>

        <div className="flex flex-col justify-between gap-5 pb-1 md:flex-row md:items-end">
          <div className="flex max-w-2xl flex-col">
            
            <h1 className="font-serif text-[32px] font-semibold leading-none tracking-tight text-oxblood">
              Testimony workspace
            </h1>
            <p className="mt-2 font-serif text-[15px] italic leading-6 text-secondary">
              Preserve the raw witness record. Clarify chronological narratives without
              compromising evidentiary integrity.
            </p>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            {isOperator ? (
              <button
                type="button"
                onClick={() => setShowAddTestimony(true)}
                className="flex items-center gap-2 rounded bg-oxblood px-6 py-1.5 text-sm font-medium text-surface-bright shadow-md transition-all hover:bg-primary"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                <span>Add testimony</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex">
          <div className="relative w-full max-w-md">
            <select
              aria-label="Select a witness testimony"
              value={testimony.id}
              onChange={(event) => router.push(`/cases/${caseId}/testimonies/${event.target.value}`)}
              className="w-full appearance-none rounded-lg border border-tan bg-surface py-2 pl-3 pr-9 text-sm font-medium text-on-surface shadow-sm focus:border-oxblood focus:outline-none focus:ring-2 focus:ring-oxblood/20"
            >
              {caseTestimonies.map((item) => {
                const witness = witnessById.get(item.witness_id);
                const name = witness?.display_name || item.witness_identifier || "Witness";
                const itemStatus = processingMeta(item.processing_status);
                return (
                  <option key={item.id} value={item.id}>
                    {name} — {testimonyRef(item.id)} · {itemStatus.label}
                  </option>
                );
              })}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-secondary">
              expand_more
            </span>
          </div>
        </div>
        <div className="w-full rounded-xl bg-surface-container-lowest p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => {
              const isActive = index === currentStep;
              const isDone = done[index];
              return (
                <div
                  key={step.label}
                  className={`flex items-center gap-4 rounded-lg p-2 transition-all ${
                    isActive
                      ? "relative overflow-hidden bg-primary-fixed/40 shadow-sm"
                      : isDone
                        ? "bg-surface-container-low"
                        : "bg-surface-container-lowest opacity-70"
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isActive
                        ? "bg-oxblood text-surface-bright"
                        : isDone
                          ? "bg-primary/10 text-primary"
                          : "bg-surface-container-high text-secondary"
                    }`}
                  >
                    {isDone && !isActive ? (
                      <span className="material-symbols-outlined text-[18px]">check</span>
                    ) : (
                      String(index + 1).padStart(2, "0")
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span
                      className={`text-[11px] uppercase tracking-wider ${
                        isActive ? "font-semibold text-on-primary-fixed-variant" : "text-secondary"
                      }`}
                    >
                      {isActive ? "Active Review" : step.caption}
                    </span>
                    <span
                      className={`truncate text-sm ${
                        isActive ? "font-bold text-on-primary-fixed" : "text-on-surface"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {index < STEPS.length - 1 ? (
                    <span className="material-symbols-outlined ml-auto hidden text-[20px] text-outline-variant lg:block">
                      arrow_forward
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {error ? (
        <div className="mx-8 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      <main className="w-full px-8 pb-10">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-8">
            <div className="relative flex flex-col gap-6 rounded-xl bg-surface-container-lowest p-6 shadow-md">
              <div className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-center">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-2xl font-semibold text-on-surface">{currentName}</h3>
                    <span className="rounded-full bg-secondary-fixed px-2 py-0.5 text-[11px] font-semibold text-on-secondary-fixed">
                      {humanize(testimony.processing_status)}
                    </span>
                  </div>
                  <span className="mt-0.5 font-serif text-[15px] text-secondary">
                    {testimonyRef(testimony.id)} · Witness account · Recorded {formatDateTime(testimony.submitted_at)}
                  </span>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <div className="inline-flex rounded-lg bg-surface-container p-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab("original")}
                      className={`rounded px-4 py-1 text-xs font-semibold transition-all ${
                        activeTab === "original"
                          ? "bg-surface-container-lowest text-oxblood shadow-sm"
                          : "text-secondary hover:text-on-surface"
                      }`}
                    >
                      Original
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("refined")}
                      className={`rounded px-4 py-1 text-xs font-semibold transition-all ${
                        activeTab === "refined"
                          ? "bg-surface-container-lowest text-oxblood shadow-sm"
                          : "text-secondary hover:text-on-surface"
                      }`}
                    >
                      Refined draft
                    </button>
                  </div>
                  <span className="rounded bg-surface-container-low px-2.5 py-1 font-mono text-[11px] text-on-surface">
                    Version {testimony.transcript_version}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-secondary">
                  {activeTab === "original" ? "Original Statement" : "Refined Statement · Clean Evidentiary Copy"}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-outline-variant">
                  <span className="material-symbols-outlined text-[14px]">lock</span>
                  Tamper-evident log active
                </span>
              </div>

              <div className="flex flex-col gap-4 text-[16px] leading-[26px] text-on-surface">
                {displayText ? (
                  <p className="whitespace-pre-wrap font-serif text-xl font-normal leading-relaxed text-on-surface">
                    {displayText}
                  </p>
                ) : (
                  <p className="text-sm text-secondary">
                    No transcript yet. The original audio is preserved below.
                  </p>
                )}

                {latestClarification?.answer ? (
                  <div className="group relative rounded-lg bg-tertiary-fixed/30 p-4 shadow-sm transition-all hover:bg-tertiary-fixed/40">
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-tertiary">
                        <span className="material-symbols-outlined text-[16px]">history_toggle_off</span>
                        <span>Clarification response</span>
                      </div>
                      <span className="rounded bg-tertiary-container px-2 py-0.5 text-[11px] font-medium text-surface-bright">
                        Preserved
                      </span>
                    </div>
                    <p className="font-serif text-xl font-medium italic leading-relaxed text-tertiary">
                      “{latestClarification.answer.answer_text}”
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-on-tertiary-fixed-variant">
                      <span>{latestClarification.text}</span>
                      <span>{latestClarification.answer.answer_kind === "unknown" ? "Stored as unknown" : "Answer"}</span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="mt-2 flex flex-col gap-2 rounded-lg bg-surface-container-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                      <span className="material-symbols-outlined text-[16px]">edit_note</span>
                      {Math.max(versions.length - 1, 0)} clarity edit{versions.length - 1 === 1 ? "" : "s"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
                      <span className="material-symbols-outlined text-[16px]">fact_check</span>
                      No new facts added
                    </span>
                  </div>
                  <span className="text-[11px] text-secondary">
                    Review every change against the original account.
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-secondary-fixed-dim" />
                    Saved just now
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <span>{versions.length} version{versions.length === 1 ? "" : "s"}</span>
                    <span className="material-symbols-outlined text-[14px]">history</span>
                  </span>
                </div>
              </div>

              {hasCorrections ? (
                <details className="rounded-lg border border-line bg-surface-container-low px-4 py-3">
                  <summary className="cursor-pointer text-xs font-semibold text-secondary">
                    Original transcript (v1, unchanged)
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-on-surface-variant">{original}</p>
                </details>
              ) : null}

              {isOperator ? (
                <details className="rounded-lg border border-line bg-surface-container-low px-4 py-3">
                  <summary className="cursor-pointer text-xs font-semibold text-secondary">
                    + Add a correction (appends a version, never replaces the original)
                  </summary>
                  <form className="mt-3 space-y-3" onSubmit={handleCorrection}>
                    <textarea
                      className="min-h-28 w-full rounded-lg border border-tan bg-surface px-3 py-2 text-sm text-on-surface focus:border-oxblood focus:outline-none focus:ring-2 focus:ring-oxblood/20"
                      maxLength={100_000}
                      value={correction}
                      onChange={(event) => setCorrection(event.target.value)}
                      placeholder="Corrected transcript…"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingCorrection || !correction.trim()}
                        className="rounded bg-oxblood px-4 py-1.5 text-xs font-semibold text-surface-bright transition-colors hover:bg-primary disabled:opacity-50"
                      >
                        {savingCorrection ? "Saving…" : "Save correction"}
                      </button>
                    </div>
                  </form>
                </details>
              ) : null}
            </div>

            {/* <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-surface-container-lowest p-4 shadow-sm sm:flex-row">
              <div className="flex w-full items-center gap-4 sm:w-auto">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-oxblood text-surface-bright shadow-sm">
                  <span className="material-symbols-outlined text-[22px]">graphic_eq</span>
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-on-surface">
                    {audioAssets[0]?.filename ?? "No audio attached"}
                  </span>
                  <span className="text-xs text-secondary">
                    {audioAssets[0]
                      ? `${formatBytes(audioAssets[0].file_size)} · original recording preserved`
                      : "Transcript-only testimony is supported"}
                  </span>
                </div>
              </div>
              {audioAssets[0] && session ? (
                <div className="w-full sm:w-56">
                  <AuthenticatedAudio
                    contentUrl={audioAssets[0].content_url}
                    token={session.token}
                    filename={audioAssets[0].filename}
                  />
                </div>
              ) : (
                <div className="flex h-8 w-full items-center justify-between gap-1 rounded bg-surface-container px-2 py-1 sm:w-48">
                  {[3, 5, 7, 4, 6, 8, 5, 3, 6, 7, 4, 2].map((height, index) => (
                    <div
                      key={index}
                      className={`w-1 rounded ${height > 6 ? "bg-primary" : "bg-secondary"}`}
                      style={{ height: `${height * 4}px` }}
                    />
                  ))}
                </div>
              )}
            </div> */}

            <div className="flex flex-col gap-4">
              <div className="flex flex-col justify-between rounded-xl bg-surface-container-lowest p-4 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-on-surface">Analysis</h3>
                    {analysisResult ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          analysisResult.scene_ready
                            ? "bg-secondary-container text-on-secondary-container"
                            : "bg-tertiary-fixed text-on-tertiary-fixed-variant"
                        }`}
                      >
                        {analysisResult.scene_ready ? "Scene ready" : "Detail missing"}
                      </span>
                    ) : null}
                  </div>
                  {analysisResult ? (
                    <p className="mt-1 text-xs text-secondary">
                      {analysisResult.analysis.entities.length} entities ·{" "}
                      {analysisResult.analysis.actions.length} actions ·{" "}
                      {analysisResult.analysis.uncertainties.length} uncertainties
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-secondary">
                      No analysis yet. Run analysis from Processing.
                    </p>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/cases/${caseId}/testimonies/${testimony.id}/analysis`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-oxblood hover:underline"
                  >
                    View analysis
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </Link>
                  {isOperator ? (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={!canRunAnalysis || analysisBusy}
                      className="rounded border border-tan bg-surface px-3 py-1.5 text-[11px] font-semibold text-oxblood transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {analysisBusy ? "Starting…" : analysisResult ? "Re-run analysis" : "Run analysis"}
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl bg-surface-container-lowest p-4 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-on-surface">Scene specification</h3>
                    {scene ? (
                      <span className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                        v{scene.version}
                      </span>
                    ) : null}
                  </div>
                  {scene ? (
                    <>
                      <p className="mt-1 text-xs text-secondary">{scene.specification.title}</p>
                      <p className="mt-0.5 text-[11px] text-secondary">
                        {scene.specification.entities.length} entities ·{" "}
                        {scene.specification.actions.length} actions ·{" "}
                        {scene.specification.uncertainties.length} uncertainties
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-secondary">
                      {clarificationPending
                        ? "Answer the scene question before building."
                        : "Not built yet. Open to build the scene."}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/cases/${caseId}/testimonies/${testimony.id}/scene`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-oxblood hover:underline"
                  >
                    {scene ? "View scene specification" : "Open scene specification"}
                    <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </Link>
                  {isOperator ? (
                    <button
                      type="button"
                      onClick={() => void buildScene()}
                      disabled={clarificationPending || sceneBusy}
                      className="rounded border border-tan bg-surface px-3 py-1.5 text-[11px] font-semibold text-oxblood transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sceneBusy
                        ? "Building…"
                        : scene
                          ? "Rebuild specification"
                          : "Build specification"}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <ExtractEvents
              caseId={caseId}
              testimonyId={testimony.id}
              witnessId={testimony.witness_id}
              token={session?.token ?? ""}
              isOperator={Boolean(isOperator)}
            />
          </div>

          <div className="flex flex-col gap-4 lg:col-span-4">
            {/*<div className="flex flex-col gap-4 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded bg-tertiary text-on-tertiary">
                    <span className="material-symbols-outlined text-[16px]">balance</span>
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-on-surface">Review assistant</h2>
                </div>
                <span className="rounded bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Legal QA
                </span>
              </div>
              <p className="font-serif text-[15px] text-secondary">
                AI-assisted stylistic coherence with human validation safeguards enabled.
              </p>

              <div className="flex flex-col gap-1 rounded-lg bg-surface-container-low p-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                    01 Clarity improvement
                  </span>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${hasCorrections ? "text-primary" : "text-secondary"}`}>
                    <span className="material-symbols-outlined text-[14px]">
                      {hasCorrections ? "check_circle" : "pending"}
                    </span>
                    {hasCorrections ? "Recorded" : "Not started"}
                  </span>
                </div>
                <p className="text-sm text-on-surface">
                  {hasCorrections
                    ? "Correction versions are recorded. The original statement remains unchanged."
                    : "No clarity edits yet. Corrections append a new version and never replace the original."}
                </p>
              </div>

              <div className="flex flex-col gap-1 rounded-lg bg-secondary-container/40 p-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                    <span className="material-symbols-outlined text-[16px]">schedule</span>
                    02 Check the time
                  </span>
                  <span className="rounded bg-error-container px-2 py-0.5 text-[10px] font-bold uppercase text-on-error-container">
                    {clarificationPending ? "Review" : "Idle"}
                  </span>
                </div>
                <p className="text-sm text-on-surface">
                  {clarificationPending
                    ? clarification?.current_question?.text
                    : "Compare this account with other witnesses before finalising."}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <Link href={`/cases/${caseId}/timeline`} className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:text-oxblood">
                    <span>Open in timeline</span>
                    <span className="material-symbols-outlined text-[16px]">trending_flat</span>
                  </Link>
                </div>
              </div>

              <div className="mt-1 flex flex-col gap-2 rounded-lg bg-surface-container-low p-4">
                <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
                  Before finalising
                </span>
                <div className="flex flex-col gap-1">
                  <label className="flex cursor-pointer items-start gap-2">
                    <input defaultChecked disabled className="mt-1 h-4 w-4 rounded accent-oxblood" type="checkbox" />
                    <span className="text-xs text-on-surface">Original raw audio transcript retained in archive</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2">
                    <input defaultChecked disabled className="mt-1 h-4 w-4 rounded accent-oxblood" type="checkbox" />
                    <span className="text-xs text-on-surface">Source entity and witness profile linked</span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2 rounded bg-surface-container p-1.5 transition-colors hover:bg-surface-container-high">
                    <input
                      checked={approval}
                      onChange={(event) => setApproval(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded accent-oxblood"
                      type="checkbox"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-primary">Witness approval recorded</span>
                      <span className="text-xs text-secondary">Requires verbal confirmation or signed verification receipt.</span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded bg-surface-container p-2 text-secondary">
                <span className="material-symbols-outlined mt-0.5 flex-shrink-0 text-[18px] text-tertiary">lock_clock</span>
                <p className="text-xs">
                  <span className="font-semibold text-on-surface">Judicial safeguard:</span> Finalised
                  statements are permanently sealed. Revisions spawn a new version.
                </p>
              </div>
            </div> */}

            {/* <div className="flex flex-col gap-3 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-on-surface">Processing</h2>
              <ProcessingActions
                testimony={testimony}
                token={session?.token ?? ""}
                isOperator={Boolean(isOperator)}
                hasAnalysis={analysisResult !== null}
                hasSceneSpec={scene !== null}
                clarificationPending={clarificationPending}
                onChanged={load}
              />
            </div> */}

            <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-surface-container-lowest p-4 shadow-sm sm:flex-row">
              <div className="flex w-full items-center gap-4 sm:w-auto">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-oxblood text-surface-bright shadow-sm">
                  <span className="material-symbols-outlined text-[22px]">graphic_eq</span>
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-on-surface">
                    {audioAssets[0]?.filename ?? "No audio attached"}
                  </span>
                  <span className="text-xs text-secondary">
                    {audioAssets[0]
                      ? `${formatBytes(audioAssets[0].file_size)} · original recording preserved`
                      : "Transcript-only testimony is supported"}
                  </span>
                </div>
              </div>
              {audioAssets[0] && session ? (
                <div className="w-full sm:w-56">
                  <AuthenticatedAudio
                    contentUrl={audioAssets[0].content_url}
                    token={session.token}
                    filename={audioAssets[0].filename}
                  />
                </div>
              ) : (
                <div className="flex h-8 w-full items-center justify-between gap-1 rounded bg-surface-container px-2 py-1 sm:w-48">
                  {[3, 5, 7, 4, 6, 8, 5, 3, 6, 7, 4, 2].map((height, index) => (
                    <div
                      key={index}
                      className={`w-1 rounded ${height > 6 ? "bg-primary" : "bg-secondary"}`}
                      style={{ height: `${height * 4}px` }}
                    />
                  ))}
                </div>
              )}
            </div>

            <ReferenceImages
              testimonyId={testimony.id}
              token={session?.token ?? ""}
              images={imageAssets}
              isOperator={Boolean(isOperator)}
              onUploaded={load}
            />

            <ClarificationPanel
              testimonyId={testimony.id}
              token={session?.token ?? ""}
              state={clarification}
              isOperator={Boolean(isOperator)}
              onChanged={load}
            />
          </div>
        </div>
      </main>

      <footer className="sticky bottom-0 left-0 right-0 z-40 w-full bg-surface-container-lowest px-8 py-2 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 rounded bg-secondary-fixed/50 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-on-secondary-fixed">
              <span className="material-symbols-outlined text-[16px]">info</span>
              <span>{status.label}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-on-surface-variant">
              <span>Not yet attested by witness {currentName}</span>
              <span className="text-outline-variant">•</span>
              <span className="font-serif italic text-secondary">Jurisdiction: Southern District Court</span>
            </div>
          </div>
          <div className="flex w-full items-center justify-end gap-4 sm:w-auto">
            <Link
              href={`/cases/${caseId}/timeline`}
              className="rounded bg-surface-container-low px-6 py-1.5 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container"
            >
              View timeline
            </Link>
            <Link
              href={`/cases/${caseId}/testimonies/${testimony.id}/video`}
              className="group flex items-center gap-2 rounded bg-oxblood px-8 py-1.5 text-sm font-medium text-surface-bright shadow-md transition-all hover:bg-primary"
            >
              <span>Review &amp; finalise</span>
              <span className="material-symbols-outlined text-[18px] transition-transform group-hover:translate-x-1">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      </footer>

            <AddTestimonyDrawer
        key={`${showAddTestimony}-${testimony.witness_id}`}
        open={showAddTestimony}
        onClose={() => setShowAddTestimony(false)}
        caseId={caseId}
        caseTitle={caseItem?.title ?? "Case"}
        witnesses={witnesses}
        token={session?.token ?? ""}
        defaultWitnessId={testimony.witness_id}
      />
    </div>
  );
}
