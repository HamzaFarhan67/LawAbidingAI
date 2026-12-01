"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { AttributeList } from "@/components/testimony/AttributeList";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  AnalysisResult,
  CaseSummary,
  ProcessingJob,
  Testimony,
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

function SectionCard({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <details open className="group rounded-xl bg-surface-container-lowest shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <div className="flex items-baseline gap-2">
          <h2 className="font-serif text-lg font-semibold text-on-surface">{title}</h2>
          {typeof count === "number" ? (
            <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              {count}
            </span>
          ) : null}
        </div>
        <span className="material-symbols-outlined text-[20px] text-secondary transition-transform group-open:rotate-180">
          expand_more
        </span>
      </summary>
      <div className="border-t border-surface-container px-5 py-4">{children}</div>
    </details>
  );
}

export default function AnalysisPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [witness, setWitness] = useState<Witness | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const [loadedCase, loadedTestimony, loadedAnalysis, loadedWitnesses] = await Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
      optional(apiFetch<AnalysisResult>(`/testimonies/${testimonyId}/analysis`, { token: session.token })),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
    ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setAnalysis(loadedAnalysis);
    setWitness(loadedWitnesses.find((item) => item.id === loadedTestimony.witness_id) ?? null);
  }, [caseId, session, testimonyId]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the analysis.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  useEffect(() => {
    if (testimony?.processing_status !== "analysing") return;
    const timer = setInterval(() => {
      void load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(timer);
  }, [testimony?.processing_status, load]);

  async function runAnalysis() {
    if (!session || !testimony) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="mx-auto w-full max-w-6xl px-6 py-16 text-sm text-saddle">Loading analysis…</div>;
  }

  if (!testimony) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error ?? "Testimony not found."}
        </div>
      </div>
    );
  }

  const name = witness?.display_name || testimony.witness_identifier || "Witness";
  const data = analysis?.analysis ?? null;
  const isOperator = caseItem?.role === "operator";
  const hasTranscript = Boolean(testimony.effective_transcript ?? testimony.transcript);
  const analysing = testimony.processing_status === "analysing";

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <div className="mb-4 flex items-center gap-2 text-[11px] uppercase tracking-widest text-saddle">
        <Link href={`/cases/${caseId}`} className="hover:text-oxblood">
          {caseRef(caseId)}
        </Link>
        <span className="text-saddle/50">/</span>
        <Link href={`/cases/${caseId}/testimonies/${testimonyId}`} className="hover:text-oxblood">
          {testimonyRef(testimony.id)}
        </Link>
        <span className="text-saddle/50">/</span>
        <span className="font-semibold text-oxblood">Analysis</span>
      </div>

      <div className="flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            {caseItem?.title}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">
            Testimony analysis
          </h1>
          <p className="mt-1 text-sm text-saddle">
            {name} · {testimonyRef(testimony.id)}
            {analysis ? ` · Analysed ${formatDateTime(analysis.created_at)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/cases/${caseId}/testimonies/${testimonyId}`}
            className="inline-flex items-center gap-2 rounded-lg border border-linen bg-[#FAF5EE] px-4 py-2.5 text-sm font-semibold text-saddle transition-colors hover:bg-linen/40 hover:text-espresso"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to testimony
          </Link>
          {isOperator ? (
            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={busy || analysing || !hasTranscript}
              className="inline-flex items-center gap-2 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment shadow-sm transition-colors hover:bg-oxblood-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              {busy ? "Starting…" : analysing ? "Analysing…" : analysis ? "Re-run analysis" : "Run analysis"}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      {!analysis || !data ? (
        <div className="mt-8 rounded-xl border border-dashed border-linen bg-[#FAF5EE] px-6 py-14 text-center">
          <p className="font-serif text-xl font-semibold text-espresso">No analysis yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-saddle">
            Run analysis to extract people, objects, actions and uncertainties from the testimony.
          </p>
          {isOperator ? (
            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={busy || analysing || !hasTranscript}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-oxblood-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              {busy ? "Starting…" : analysing ? "Analysing…" : "Run analysis"}
            </button>
          ) : (
            <Link
              href={`/cases/${caseId}/testimonies/${testimonyId}`}
              className="mt-4 inline-block rounded-lg border border-linen bg-surface px-5 py-2.5 text-sm font-semibold text-saddle"
            >
              Back to testimony
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-lg bg-surface-container-lowest px-5 py-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Scene ready</p>
              <p className="mt-1 font-serif text-xl font-semibold text-espresso">
                {data.scene_ready ? "Yes" : "No"}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest px-5 py-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Entities</p>
              <p className="mt-1 font-serif text-xl font-semibold text-espresso">{data.entities.length}</p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest px-5 py-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Actions</p>
              <p className="mt-1 font-serif text-xl font-semibold text-espresso">{data.actions.length}</p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest px-5 py-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Uncertainties</p>
              <p className="mt-1 font-serif text-xl font-semibold text-espresso">
                {data.uncertainties.length}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <SectionCard title="People, objects and place" count={data.entities.length}>
              {data.entities.length === 0 ? (
                <p className="text-xs text-saddle">No entities extracted.</p>
              ) : (
                <ul className="space-y-4">
                  {data.entities.map((entity, index) => (
                    <li key={`${entity.label.value}-${index}`}>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-surface-container px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                          {entity.kind}
                        </span>
                        <span className="text-sm font-medium text-espresso">{entity.label.value}</span>
                      </div>
                      {entity.attributes.length > 0 ? (
                        <div className="mt-2">
                          <AttributeList attributes={entity.attributes} />
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard title="Witness viewpoint">
              {data.witness_viewpoint ? (
                <AttributeList attributes={[data.witness_viewpoint]} />
              ) : (
                <p className="text-xs text-saddle">No viewpoint recorded.</p>
              )}
            </SectionCard>

            <SectionCard title="Actions" count={data.actions.length}>
              <AttributeList attributes={data.actions} empty="No actions extracted." />
            </SectionCard>

            <SectionCard title="Spatial relationships" count={data.spatial_relationships.length}>
              <AttributeList
                attributes={data.spatial_relationships}
                empty="No spatial relationships extracted."
              />
            </SectionCard>

            <SectionCard title="Timing" count={data.temporal_references.length}>
              <AttributeList
                attributes={data.temporal_references}
                empty="No timing information extracted."
              />
            </SectionCard>

            <SectionCard title="Uncertainties" count={data.uncertainties.length}>
              <AttributeList attributes={data.uncertainties} empty="No uncertainties recorded." />
            </SectionCard>

            <SectionCard title="Missing scene information" count={data.missing_information.length}>
              {data.missing_information.length === 0 ? (
                <p className="text-xs text-saddle">No missing information flagged.</p>
              ) : (
                <ul className="space-y-2">
                  {data.missing_information.map((item) => (
                    <li key={item.key} className="rounded-lg border border-line px-3 py-2 text-xs leading-5 text-espresso">
                      {item.description}
                      {item.required_for_scene ? (
                        <span className="ml-1 font-semibold text-oxblood">(needed for the scene)</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}
