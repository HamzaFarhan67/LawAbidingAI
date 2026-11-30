"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { AuthenticatedVideo } from "@/components/media/AuthenticatedMedia";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, generationMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  ClarificationState,
  SceneSpecificationRecord,
  Testimony,
  VideoGeneration,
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

export default function PovStudioPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [scene, setScene] = useState<SceneSpecificationRecord | null>(null);
  const [generations, setGenerations] = useState<VideoGeneration[]>([]);
  const [clarification, setClarification] = useState<ClarificationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [fov, setFov] = useState(120);

  const isOperator = caseItem?.role === "operator";
  const current =
    scene === null ? null : (generations.find((item) => item.scene_specification_id === scene.id) ?? null);

  const load = useCallback(async () => {
    if (!session) return;
    const [loadedCase, loadedTestimony, loadedScene, loadedGenerations, loadedClarification, loadedWitnesses] =
      await Promise.all([
        apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
        apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
        optional(
          apiFetch<SceneSpecificationRecord>(`/testimonies/${testimonyId}/scene-specifications/latest`, {
            token: session.token,
          }),
        ),
        apiFetch<VideoGeneration[]>(`/testimonies/${testimonyId}/video-generations`, { token: session.token }),
        optional(apiFetch<ClarificationState>(`/testimonies/${testimonyId}/clarification`, { token: session.token })),
        apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
      ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setScene(loadedScene);
    setGenerations(loadedGenerations);
    setClarification(loadedClarification);
    setWitnesses(loadedWitnesses);
  }, [caseId, testimonyId, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the POV studio.");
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
    return <div className="w-full px-8 py-16 text-sm text-saddle">Loading POV studio…</div>;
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

  const witness = witnesses.find((item) => item.id === testimony.witness_id);
  const witnessName = witness?.display_name || testimony.witness_identifier || "Witness";
  const witnessIdentifier = testimony.witness_identifier ?? "Witness";
  const answered = clarification?.questions.filter((item) => item.answer) ?? [];
  const earlier = generations.filter(
    (item) => item.status === "succeeded" && item.id !== current?.id && item.content_url,
  );
  const status = current ? generationMeta(current.status) : null;
  const actions = scene?.specification.actions ?? [];
  const temporal = scene?.specification.temporal ?? [];
  const retryBlocked =
    current !== null && current.attempts >= current.max_attempts && current.status === "failed";
  const canGenerate =
    Boolean(isOperator) && Boolean(scene) && confirmed && (!current || current.status === "failed");

  return (
    <div className="flex w-full flex-col">
      

      <section className="w-full px-8 pb-4 pt-6">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="flex max-w-3xl flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-saddle">
            <span>Workspace</span>
            <span className="text-saddle/50">/</span>
            <Link href={`/cases/${caseId}`} className="transition-colors hover:text-oxblood">
              {caseRef(caseId)}
            </Link>
            <span className="text-saddle/50">/</span>
            <span className="font-semibold text-oxblood">POV Studio</span>
          </div>
              
            </div>
            <h1 className="font-serif text-[32px] font-semibold leading-[40px] tracking-tight text-primary">
              Witness POV Studio
            </h1>
            <p className="text-base text-secondary">
              Turn a sworn evidentiary statement into a clearly labelled, first-person perspective
              reconstruction for trial presentation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#history"
              className="inline-flex items-center gap-1 rounded bg-surface-container px-4 py-2 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container-high"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary">history</span>
              <span>View generation history</span>
              <span className="ml-1 rounded-full bg-surface-container-highest px-1.5 py-0.5 text-[11px] font-bold text-secondary">
                {earlier.length}
              </span>
            </a>
            <a href="#guidelines" className="inline-flex items-center gap-1 px-2 py-2 text-sm font-medium text-on-surface-variant underline decoration-outline-variant underline-offset-4 transition-colors hover:text-primary">
              <span className="material-symbols-outlined text-[18px]">gavel</span>
              <span>Reconstruction guidelines</span>
            </a>
          </div>
        </div>
      </section>

      {error ? (
        <div className="mx-auto w-full max-w-7xl px-8">
          <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">{error}</div>
        </div>
      ) : null}

      {!scene ? (
        <section className="mx-auto w-full max-w-3xl px-8 py-16 text-center">
          <p className="font-serif text-2xl font-semibold text-on-surface">Build a scene specification first</p>
          <p className="mx-auto mt-2 max-w-lg text-sm text-saddle">
            Video generation uses the witness&apos;s validated scene specification. Analyse the
            testimony, answer any scene questions, and build the scene specification.
          </p>
          <Link
            href={`/cases/${caseId}/testimonies/${testimony.id}`}
            className="mt-4 inline-block rounded bg-oxblood px-5 py-2 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
          >
            Open testimony
          </Link>
        </section>
      ) : (
        <section className="w-full px-8 pb-10">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-8">
              <div className="relative w-full overflow-hidden rounded-xl bg-primary p-6 text-on-primary shadow-md">
                <div className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-on-primary/5 blur-2xl" />
                <div className="relative z-10 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded bg-on-primary/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-primary-fixed">
                      <span className="material-symbols-outlined text-[14px]">fact_check</span>
                      {current?.status === "succeeded" ? "Reconstruction generated" : "Ready for reconstruction"}
                    </span>
                    <span className="font-mono text-[11px] text-primary-fixed/80">
                      HASH: SHA256-{scene.id.slice(0, 9)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-serif text-2xl font-semibold text-surface-bright">A perspective, not proof.</h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-primary-fixed/90">
                      Synthesize a precise first-person optical recreation from {witnessName}&apos;s
                      sealed deposition. Only authenticated sworn paragraphs are passed into the spatial
                      rendering engine to preserve demonstrative admissibility.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest/15 px-3 py-1 text-sm text-surface-bright backdrop-blur-sm">
                      <span className="material-symbols-outlined text-[16px] text-surface-bright">check_circle</span>
                      Finalised Source ({testimonyRef(testimony.id)})
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest/15 px-3 py-1 text-sm text-surface-bright backdrop-blur-sm">
                      <span className="material-symbols-outlined text-[16px] text-surface-bright">verified</span>
                      Source record linked
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest/15 px-3 py-1 text-sm text-surface-bright backdrop-blur-sm">
                      <span className="material-symbols-outlined text-[16px] text-surface-bright">shield_with_heart</span>
                      {scene.specification.uncertainties.length} uncertainties preserved
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex w-full flex-col gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-2 pb-1 sm:flex-row sm:items-center">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                      Optical Model Calibration
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-on-surface">
                      Spatial geometry &amp; vantage schematic
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="rounded bg-surface-container px-2 py-0.5 font-mono text-[11px] text-on-surface-variant">
                      1.72m Eye Elevation
                    </span>
                    <span className="rounded bg-secondary-fixed px-2 py-0.5 text-[11px] font-semibold text-on-secondary-fixed">
                      {fov}° FOV Conical
                    </span>
                  </div>
                </div>

                <div className="relative flex h-72 w-full items-center justify-center overflow-hidden rounded-lg bg-surface-container-highest sm:h-80">
                  <svg className="absolute inset-0 h-full w-full text-outline-variant/40" fill="none" preserveAspectRatio="none" viewBox="0 0 800 400">
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="0" y1="160" y2="400" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="160" y1="160" y2="400" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="320" y1="160" y2="400" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="480" y1="160" y2="400" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="640" y1="160" y2="400" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="400" x2="800" y1="160" y2="400" />
                    <line stroke="currentColor" strokeDasharray="3 3" strokeWidth="1" x1="320" x2="480" y1="200" y2="200" />
                    <line stroke="currentColor" strokeDasharray="3 3" strokeWidth="1" x1="240" x2="560" y1="240" y2="240" />
                    <line stroke="currentColor" strokeWidth="1.2" x1="140" x2="660" y1="290" y2="290" />
                    <line stroke="currentColor" strokeWidth="1.5" x1="40" x2="760" y1="350" y2="350" />
                    <line stroke="currentColor" strokeDasharray="6 4" strokeWidth="1.5" x1="0" x2="800" y1="160" y2="160" />
                    <polygon fill="currentColor" fillOpacity="0.08" points="400,380 260,190 540,190" />
                    <circle cx="400" cy="380" fill="#4f1718" r="6" />
                    <circle cx="340" cy="220" fill="#ba1a1a" r="5" />
                    <circle className="animate-ping" cx="340" cy="220" opacity="0.6" r="14" stroke="#ba1a1a" strokeDasharray="2 2" strokeWidth="1" />
                  </svg>

                  <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-surface-container-lowest/90 px-2 py-0.5 text-[11px] text-on-surface shadow-sm">
                      <span className="material-symbols-outlined text-[13px] text-primary">videocam</span>
                      Perspective: Observer ({witnessName})
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-surface-container-lowest/90 px-2 py-0.5 font-mono text-[11px] text-on-surface shadow-sm">
                      Scene spec v{scene.version}
                    </span>
                  </div>
                  <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-1.5">
                    <span className="rounded bg-oxblood px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-on-primary-container">
                      Simulated Viewport
                    </span>
                    <span className="rounded bg-surface-container-lowest/90 px-2 py-0.5 font-mono text-[11px] text-on-surface">
                      Optics: {fov === 120 ? "35mm Prime Equivalent" : `${fov}° Conical`}
                    </span>
                  </div>
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-surface-container-lowest/90 text-primary shadow-md">
                      <span className="material-symbols-outlined text-[26px]">visibility</span>
                    </div>
                    <span className="rounded bg-surface-container-lowest/90 px-3 py-1 text-sm font-medium text-on-surface shadow-sm backdrop-blur-sm">
                      Point-of-View: {witnessName}
                    </span>
                    <span className="mt-1 text-[11px] text-secondary">Illustrative vantage schematic</span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between rounded bg-surface-container-lowest/95 px-3 py-1.5 text-xs shadow-sm backdrop-blur-md">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-[11px] text-secondary">
                        <span className="material-symbols-outlined text-[14px]">wb_twilight</span>
                        Lighting from source record
                      </span>
                      <span className="hidden text-outline-variant sm:inline">·</span>
                      <span className="hidden items-center gap-1 text-[11px] text-secondary sm:flex">
                        <span className="material-symbols-outlined text-[14px]">wb_sunny</span>
                        Scene specification v{scene.version}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold tracking-wide text-primary">ILLUSTRATIVE EXHIBIT</span>
                  </div>
                </div>
              </div>

              <div className="flex w-full flex-col gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-2 pb-1 sm:flex-row sm:items-baseline">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                      Narrative Architecture
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-on-surface">
                      Scene plan &amp; chronological beats
                    </h3>
                  </div>
                  <span className="font-serif text-[15px] italic text-secondary">
                    Derived from {testimonyRef(testimony.id)} · {formatDateTime(scene.created_at)}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {actions.length === 0 ? (
                    <p className="rounded-lg bg-surface-container-low p-4 text-sm text-on-surface-variant">
                      {scene.specification.summary}
                    </p>
                  ) : (
                    actions.slice(0, 5).map((action, index) => (
                      <div
                        key={`${action.value}-${index}`}
                        className="group flex flex-col items-start gap-4 rounded-lg bg-surface-container-low p-4 shadow-sm transition-all hover:bg-surface-container sm:flex-row"
                      >
                        <div className="flex min-w-[70px] items-center gap-2 sm:flex-col sm:items-start">
                          <span className="font-serif text-2xl font-bold text-primary">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="rounded bg-surface-container-highest px-1.5 py-0.5 font-mono text-[11px] text-secondary">
                            {temporal[index]?.value ?? "unstated"}
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-base font-semibold text-on-surface">{action.value}</h4>
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary-fixed px-2 py-0.5 text-[11px] font-semibold text-on-secondary-fixed">
                              <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                              {action.certainty}
                            </span>
                          </div>
                          <p className="text-sm text-on-surface-variant">
                            {action.excerpt || action.explanation || "Derived from the source statement."}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-secondary">
                            <span>Source: {action.source_type.replaceAll("_", " ")}</span>
                            <span>·</span>
                            <span className="font-medium text-primary">Scene specification v{scene.version}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex w-full flex-col gap-3 rounded-xl bg-surface-container-low p-6 shadow-sm" id="guidelines">
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-[24px]">gavel</span>
                  <h4 className="text-lg font-bold text-primary">
                    Judicial reconstruction safeguards &amp; ethics protocol
                  </h4>
                </div>
                <div className="space-y-2 text-sm leading-relaxed text-on-surface-variant">
                  <p>
                    AI-generated visual reconstruction is strictly illustrative demonstrative evidence,
                    not recorded real-time surveillance footage. Unattested evidentiary gaps remain
                    neutral proxy geometry without speculative facial features, speed exaggerations, or
                    synthetic atmospheric conditions.
                  </p>
                  <p className="rounded bg-surface-container p-4 font-mono text-xs text-secondary">
                    A persistent tamper-evident watermark stating{" "}
                    <span className="font-bold text-primary">
                      &quot;SIMULATED POV — DEMONSTRATIVE EXHIBIT ONLY&quot;
                    </span>{" "}
                    appears on every exported frame.
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-col gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-xl font-semibold text-on-surface">Generated clip</h3>
                  {status ? (
                    <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-secondary">
                      {status.label}
                    </span>
                  ) : null}
                </div>
                {current?.status === "succeeded" && current.content_url && session ? (
                  <div className="space-y-3">
                    <AuthenticatedVideo contentUrl={current.content_url} token={session.token} />
                    <p className="text-xs leading-5 text-muted">
                      Illustrative visualisation generated from Witness {witnessIdentifier}&apos;s
                      account. Source material is listed alongside.
                    </p>
                  </div>
                ) : current?.status === "failed" ? (
                  <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
                    {current.error_message ?? "Video generation failed. You can retry from the panel on the right."}
                  </div>
                ) : current?.status === "queued" || current?.status === "running" ? (
                  <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-tan bg-surface-container-low/50 text-center">
                    <span className="material-symbols-outlined animate-spin text-primary">progress_activity</span>
                    <p className="text-sm text-secondary">Generating illustrative video…</p>
                  </div>
                ) : (
                  <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-tan bg-surface-container-low/50 px-6 text-center">
                    <p className="max-w-sm text-sm text-secondary">
                      No clip generated yet for this scene specification. Review the scene plan, then
                      generate from the panel on the right.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex w-full flex-col gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm" id="history">
                <h3 className="font-serif text-xl font-semibold text-on-surface">
                  Generation history {earlier.length > 0 ? `(${earlier.length})` : ""}
                </h3>
                {earlier.length === 0 ? (
                  <p className="text-xs text-secondary">
                    No earlier clips. New scene versions create new clips without overwriting previous
                    output.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {earlier.map((generation) => (
                      <div key={generation.id} className="space-y-2">
                        {session && generation.content_url ? (
                          <AuthenticatedVideo contentUrl={generation.content_url} token={session.token} />
                        ) : null}
                        <p className="text-xs text-secondary">
                          {formatDateTime(generation.created_at)} ·{" "}
                          {String(generation.parameters.scene_specification_version ?? "scene version")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <aside className="sticky top-24 flex flex-col gap-4 lg:col-span-4">
              <div className="flex w-full flex-col gap-6 rounded-xl bg-surface-container-lowest p-6 shadow-md">
                <div className="flex flex-col gap-1 pb-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-xl font-semibold text-on-surface">Generation settings</h3>
                    <span className="rounded bg-surface-container px-2 py-0.5 font-mono text-[11px] font-medium text-secondary">
                      v3.4.1
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    Model parameters calibrated for courtroom presentation.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                    Source Testimony
                  </span>
                  <div className="flex flex-col gap-1 rounded-lg bg-surface-container-low p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-primary">
                        {witnessName} · {testimonyRef(testimony.id)}
                      </span>
                      <span className="text-[11px] text-secondary">Witness</span>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs text-on-surface-variant">
                      <span>Scene specification · v{scene.version}</span>
                      <Link
                        href={`/cases/${caseId}/testimonies/${testimony.id}`}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                      >
                        <span>Read source</span>
                        <span className="material-symbols-outlined text-[13px]">open_in_new</span>
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-secondary" htmlFor="perspective-select">
                      Observer Perspective
                    </label>
                    <div className="relative">
                      <select
                        id="perspective-select"
                        className="w-full cursor-pointer appearance-none rounded bg-surface-container-low px-4 py-2 pr-10 text-sm text-on-surface shadow-sm focus:bg-surface-container focus:outline-none"
                      >
                        <option>First-person · Witness eye level (1.72m)</option>
                        <option>Overhead Orthographic · 25m Satellite</option>
                        <option>Secondary Pedestrian Vantage</option>
                      </select>
                      <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-secondary">
                        expand_more
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                        Field of View (FOV)
                      </label>
                      <span className="font-mono text-[11px] font-bold text-primary">{fov}°</span>
                    </div>
                    <input
                      className="h-2 w-full cursor-pointer rounded accent-oxblood"
                      max={150}
                      min={60}
                      type="range"
                      value={fov}
                      onChange={(event) => setFov(Number(event.target.value))}
                    />
                    <div className="flex justify-between text-[11px] text-secondary">
                      <span>60° Telephoto</span>
                      <span>120° Human</span>
                      <span>150° Wide</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-secondary" htmlFor="duration-select">
                      Sequence Duration
                    </label>
                    <div className="relative">
                      <select
                        id="duration-select"
                        className="w-full cursor-pointer appearance-none rounded bg-surface-container-low px-4 py-2 pr-10 text-sm text-on-surface shadow-sm focus:bg-surface-container focus:outline-none"
                      >
                        <option>45 seconds (Full impact + aftermath)</option>
                        <option>15 seconds (Focus impact window)</option>
                        <option>90 seconds (Extended corridor walk)</option>
                      </select>
                      <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-secondary">
                        expand_more
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                      Demonstrative Style
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        className="flex flex-col gap-1 rounded bg-oxblood p-2 text-left text-on-primary-container shadow-sm"
                      >
                        <span className="flex items-center justify-between text-sm font-bold">
                          Clay Wireframe
                          <span className="material-symbols-outlined text-[15px]">check_circle</span>
                        </span>
                        <span className="text-[11px] opacity-90">Unbiased FRE 702 standard</span>
                      </button>
                      <button
                        type="button"
                        className="flex flex-col gap-1 rounded bg-surface-container-low p-2 text-left text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <span className="text-sm font-semibold">Photoreal SIM</span>
                        <span className="text-[11px] text-secondary">Volumetric reconstruction</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-secondary" htmlFor="model-select">
                      Model Engine
                    </label>
                    <div className="relative">
                      <select
                        id="model-select"
                        className="w-full cursor-pointer appearance-none rounded bg-surface-container-low px-4 py-2 pr-10 text-sm text-on-surface shadow-sm focus:bg-surface-container focus:outline-none"
                      >
                        <option>Workspace Video Model (Certified)</option>
                        <option>Deterministic Physics Simulation Rig 2.1</option>
                      </select>
                      <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-secondary">
                        expand_more
                      </span>
                    </div>
                    <p className="pt-1 text-xs text-secondary">
                      Case documents and witness contact details will not be included in the model
                      request.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-4 pt-1">
                  {isOperator ? (
                    <>
                      <label className="group flex cursor-pointer select-none items-start gap-2">
                        <input
                          checked={confirmed}
                          onChange={(event) => setConfirmed(event.target.checked)}
                          className="mt-1 h-4 w-4 cursor-pointer rounded accent-oxblood"
                          type="checkbox"
                        />
                        <span className="text-xs leading-snug text-on-surface transition-colors group-hover:text-primary">
                          I have reviewed the source deposition ({testimonyRef(testimony.id)}) and have
                          acquired authorization to generate this demonstrative reconstruction.
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void generate()}
                        disabled={busy || !canGenerate || retryBlocked}
                        className="flex w-full items-center justify-center gap-2 rounded bg-oxblood py-3 text-base font-semibold tracking-wide text-on-primary shadow-md transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>
                          {busy
                            ? "Starting…"
                            : current?.status === "failed"
                              ? "Retry witness POV"
                              : current?.status === "succeeded"
                                ? "Clip already generated"
                                : "Generate witness POV"}
                        </span>
                        <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                      </button>
                      <div className="flex flex-col items-center gap-1 text-center">
                        <span className="text-[11px] text-on-surface-variant">
                          Estimated processing time: 2–4 minutes
                        </span>
                        <span className="flex items-center gap-1 font-mono text-[11px] text-secondary">
                          <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                          {current
                            ? `Status: ${current.status} · attempt ${current.attempts}/${current.max_attempts}`
                            : "Not generated yet · No request sent"}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="rounded bg-surface-container px-3 py-2 text-xs text-secondary">
                      Only a case operator can generate or retry a video.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex w-full items-center justify-between rounded-xl bg-surface-container-low p-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-fixed font-serif text-lg font-semibold text-on-secondary-fixed">
                    {witnessName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium leading-tight text-on-surface">{witnessName}</span>
                    <span className="text-xs text-secondary">
                      {answered.length} clarification answer{answered.length === 1 ? "" : "s"} on record
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined cursor-pointer text-secondary hover:text-primary">more_vert</span>
              </div>
            </aside>
          </div>
        </section>
      )}
    </div>
  );
}
