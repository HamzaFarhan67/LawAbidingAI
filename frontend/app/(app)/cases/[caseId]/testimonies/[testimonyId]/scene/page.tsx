"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { AttributeList } from "@/components/testimony/AttributeList";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  ClarificationState,
  SceneSpecificationRecord,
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

export default function SceneSpecificationPage() {
  const params = useParams<{ caseId: string; testimonyId: string }>();
  const { caseId, testimonyId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [testimony, setTestimony] = useState<Testimony | null>(null);
  const [witness, setWitness] = useState<Witness | null>(null);
  const [scenes, setScenes] = useState<SceneSpecificationRecord[]>([]);
  const [clarification, setClarification] = useState<ClarificationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOperator = caseItem?.role === "operator";

  const load = useCallback(async () => {
    if (!session) return;
    const [loadedCase, loadedTestimony, loadedScenes, loadedClarification, loadedWitnesses] =
      await Promise.all([
        apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
        apiFetch<Testimony>(`/testimonies/${testimonyId}`, { token: session.token }),
        optional(
          apiFetch<SceneSpecificationRecord[]>(
            `/testimonies/${testimonyId}/scene-specifications`,
            { token: session.token },
          ),
        ),
        optional(
          apiFetch<ClarificationState>(`/testimonies/${testimonyId}/clarification`, {
            token: session.token,
          }),
        ),
        apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
      ]);
    setCaseItem(loadedCase);
    setTestimony(loadedTestimony);
    setScenes(loadedScenes ?? []);
    setClarification(loadedClarification);
    setWitness(loadedWitnesses.find((item) => item.id === loadedTestimony.witness_id) ?? null);
  }, [caseId, session, testimonyId]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the scene.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  async function build() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<SceneSpecificationRecord>(
        `/testimonies/${testimonyId}/scene-specifications`,
        { method: "POST", token: session.token },
      );
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not build the scene.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="mx-auto w-full max-w-6xl px-6 py-16 text-sm text-saddle">Loading scene specification…</div>;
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

  const scene = scenes[0] ?? null;
  const spec = scene?.specification ?? null;
  const name = witness?.display_name || testimony.witness_identifier || "Witness";
  const clarificationIncomplete = Boolean(
    clarification && clarification.total_count > clarification.answered_count,
  );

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
        <span className="font-semibold text-oxblood">Scene specification</span>
      </div>

      <div className="flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            {caseItem?.title}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">
            Scene specification
          </h1>
          <p className="mt-1 text-sm text-saddle">
            {name} · {testimonyRef(testimony.id)}
            {scene ? ` · v${scene.version} · ${formatDateTime(scene.created_at)}` : ""}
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
              onClick={() => void build()}
              disabled={busy || clarificationIncomplete}
              className="inline-flex items-center gap-2 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment shadow-sm transition-colors hover:bg-oxblood-dark disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
              {busy ? "Building…" : scene ? "Rebuild scene" : "Build scene"}
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      {clarificationIncomplete ? (
        <div className="mt-4 rounded-lg border border-tan bg-sunken px-4 py-3 text-sm text-espresso">
          Answer the pending scene question before building or rebuilding the scene specification.
        </div>
      ) : null}

      {!scene || !spec ? (
        <div className="mt-8 rounded-xl border border-dashed border-linen bg-[#FAF5EE] px-6 py-14 text-center">
          <p className="font-serif text-xl font-semibold text-espresso">No scene specification yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-saddle">
            {clarificationIncomplete
              ? "Complete the pending clarification question, then build the scene specification."
              : "Build a scene specification from the analysed testimony and clarification answers."}
          </p>
          {isOperator && !clarificationIncomplete ? (
            <button
              type="button"
              onClick={() => void build()}
              disabled={busy}
              className="mt-4 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-oxblood-dark disabled:opacity-50"
            >
              {busy ? "Building…" : "Build scene specification"}
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mt-6 rounded-xl bg-surface-container-lowest p-5 shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-espresso">{spec.title}</h2>
            <p className="mt-1 text-sm leading-6 text-saddle">{spec.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-saddle">
              <span className="rounded bg-surface-container px-2 py-0.5 font-mono">v{scene.version}</span>
              <span>{scene.source_references.length} source references</span>
              <span>{spec.uncertainties.length} uncertainties preserved</span>
              <span>Illustrative only</span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <SectionCard title="Setting">
              <AttributeList attributes={[spec.setting]} />
            </SectionCard>

            <SectionCard title="People, objects and place" count={spec.entities.length}>
              {spec.entities.length === 0 ? (
                <p className="text-xs text-saddle">No entities recorded.</p>
              ) : (
                <ul className="space-y-4">
                  {spec.entities.map((entity, index) => (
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

            <SectionCard title="Actions" count={spec.actions.length}>
              <AttributeList attributes={spec.actions} empty="No actions recorded." />
            </SectionCard>

            <SectionCard title="Sequence and timing" count={spec.temporal.length}>
              <AttributeList attributes={spec.temporal} empty="No timing recorded." />
            </SectionCard>

            <SectionCard title="Spatial" count={spec.spatial.length}>
              <AttributeList attributes={spec.spatial} empty="No spatial relationships recorded." />
            </SectionCard>

            <SectionCard title="Uncertainties" count={spec.uncertainties.length}>
              <AttributeList attributes={spec.uncertainties} empty="No uncertainties recorded." />
            </SectionCard>

            {spec.clarifications.length > 0 ? (
              <SectionCard title="From clarification answers" count={spec.clarifications.length}>
                <AttributeList attributes={spec.clarifications} />
              </SectionCard>
            ) : null}

            {spec.notes.length > 0 ? (
              <SectionCard title="Notes" count={spec.notes.length}>
                <ul className="space-y-1.5">
                  {spec.notes.map((note) => (
                    <li key={note} className="text-xs leading-5 text-saddle">
                      {note}
                    </li>
                  ))}
                </ul>
              </SectionCard>
            ) : null}
          </div>

          {scenes.length > 1 ? (
            <div className="mt-6 rounded-xl bg-surface-container-lowest p-5 shadow-sm">
              <h2 className="font-serif text-lg font-semibold text-on-surface">Version history</h2>
              <ol className="mt-3 space-y-2">
                {scenes.map((version, index) => (
                  <li
                    key={version.id}
                    className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${
                      index === 0 ? "bg-surface-container-low" : ""
                    }`}
                  >
                    <span className="font-mono text-xs text-espresso">
                      v{version.version}
                      {index === 0 ? " · latest" : ""}
                    </span>
                    <span className="text-[11px] text-saddle">{formatDateTime(version.created_at)}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
