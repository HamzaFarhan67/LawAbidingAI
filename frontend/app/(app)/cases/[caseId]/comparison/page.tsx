"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  Badge,
  EmptyState,
  ErrorNote,
  Spinner,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { certaintyMeta, humanize } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  ComparisonResponse,
  ComparisonRow,
  Witness,
} from "@/types/api";

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

function RowBadges({ row }: { row: ComparisonRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {row.proposed ? <Badge tone="amber">Proposed</Badge> : null}
      {row.possible_match ? <Badge tone="blue">Possibly the same event</Badge> : null}
      {row.corroborated ? <Badge tone="green">Corroborated</Badge> : null}
      {row.conflicts.length > 0 ? <Badge tone="red">Accounts differ</Badge> : null}
      {row.inferences.some((item) => item.label === "AI inference") ? (
        <Badge tone="amber">AI inference — review</Badge>
      ) : null}
    </div>
  );
}

export default function ComparisonPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [includeProposed, setIncludeProposed] = useState(true);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
    ])
      .then(([loadedCase, loadedWitnesses]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        setSelected(loadedWitnesses.slice(0, 2).map((item) => item.id));
        setIncludeProposed(loadedCase.role === "operator");
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load witnesses.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  useEffect(() => {
    if (!session || selected.length < 2) {
      return;
    }
    let active = true;
    const query = new URLSearchParams({
      witness_ids: selected.join(","),
      include_proposed: includeProposed ? "true" : "false",
    });
    Promise.resolve()
      .then(() =>
        apiFetch<ComparisonResponse>(`/cases/${caseId}/comparisons?${query}`, {
          token: session.token,
        }),
      )
      .then((loaded) => {
        if (active) setComparison(loaded);
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError ? caught.message : "Could not load the comparison.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [caseId, selected, includeProposed, session]);

  function toggleWitness(witnessId: string) {
    const next = selected.includes(witnessId)
      ? selected.filter((item) => item !== witnessId)
      : [...selected, witnessId];
    setSelected(next);
    if (next.length < 2) {
      setComparison(null);
    }
  }

  if (loading) {
    return <Spinner label="Loading comparison" />;
  }

  if (!caseItem) {
    return <ErrorNote>{error ?? "Case not found."}</ErrorNote>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="mb-6 flex items-center gap-2 text-[11px] uppercase tracking-widest text-saddle">
        <Link href="/cases" className="hover:text-oxblood">
          Workspace
        </Link>
        <span className="text-saddle/50">/</span>
        <Link href={`/cases/${caseId}`} className="hover:text-oxblood">
          {caseRef(caseId)}
        </Link>
        <span className="text-saddle/50">/</span>
        <span className="font-semibold text-oxblood">Comparison</span>
      </div>

      <div className="flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            Witness comparison
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">
            Read the accounts side by side
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-saddle">
            Aligned by event. Differences are shown without deciding which account is correct.
          </p>
        </div>
        <Link
          href={`/cases/${caseId}/timeline`}
          className="inline-flex items-center gap-2 rounded-lg border border-linen bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold text-oxblood hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]">timeline</span>
          Back to timeline
        </Link>
      </div>

      {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}

      <section className="mt-6 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-semibold text-on-surface">Witnesses</h2>
          {caseItem.role === "operator" ? (
            <label className="flex items-center gap-2 text-xs text-saddle">
              <input
                type="checkbox"
                checked={includeProposed}
                onChange={(event) => setIncludeProposed(event.target.checked)}
              />
              Include proposed material
            </label>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {witnesses.map((witness) => (
            <button
              key={witness.id}
              type="button"
              onClick={() => toggleWitness(witness.id)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                selected.includes(witness.id)
                  ? "border-oxblood bg-primary-fixed text-oxblood"
                  : "border-linen bg-surface-container-low text-saddle hover:border-oxblood/40"
              }`}
            >
              {witness.identifier}
              {witness.display_name ? ` · ${witness.display_name}` : ""}
            </button>
          ))}
        </div>
        {selected.length < 2 ? (
          <p className="mt-3 text-xs text-saddle">Select at least two witnesses.</p>
        ) : null}
      </section>

      {selected.length >= 2 && !comparison && !error ? (
        <div className="mt-6 rounded-xl bg-surface-container-lowest p-8 text-center">
          <Spinner label="Loading comparison" />
        </div>
      ) : !comparison || comparison.rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Nothing to compare yet"
            description={
              selected.length < 2
                ? "Select two or more witnesses above."
                : "Extract and correlate events for these witnesses, then return here."
            }
            action={
              <Link
                href={`/cases/${caseId}/timeline`}
                className="rounded bg-oxblood px-4 py-2 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
              >
                Open timeline
              </Link>
            }
          />
        </div>
      ) : (
        <section className="mt-6 overflow-x-auto rounded-xl bg-surface-container-lowest shadow-sm">
          <div
            className="grid min-w-[900px] gap-0"
            style={{
              gridTemplateColumns: `minmax(240px, 1.2fr) repeat(${comparison.witnesses.length}, minmax(260px, 1fr))`,
            }}
          >
            <div className="border-b border-linen bg-surface-container-low px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-saddle">
              Event
            </div>
            {comparison.witnesses.map((witness) => (
              <div
                key={witness.id}
                className="border-b border-l border-linen bg-surface-container-low px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-saddle"
              >
                {witness.identifier}
                {witness.display_name ? ` · ${witness.display_name}` : ""}
              </div>
            ))}

            {comparison.rows.map((row) => (
              <div key={row.event_id} className="contents">
                <div className="border-b border-linen px-4 py-4">
                  <p className="font-mono text-[10px] uppercase tracking-wide text-saddle/70">
                    {row.time_label}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-on-surface">{row.title}</p>
                  <div className="mt-2">
                    <RowBadges row={row} />
                  </div>
                  {row.conflicts.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {row.conflicts.map((conflict) => (
                        <p key={conflict.id} className="text-[11px] leading-5 text-oxblood">
                          {humanize(conflict.conflict_type)}: {conflict.description}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
                {row.observations.map((cell) => (
                  <div
                    key={`${row.event_id}-${cell.witness_id}`}
                    className="border-b border-l border-linen px-4 py-4"
                  >
                    {cell.state === "not_observed" ? (
                      <p className="text-xs italic text-saddle/60">
                        Not observed by this witness
                      </p>
                    ) : (
                      <>
                        <p className="text-sm leading-6 text-on-surface">
                          {cell.description}
                        </p>
                        <blockquote className="mt-2 border-l-2 border-linen pl-2 text-xs italic leading-5 text-saddle">
                          “{cell.excerpt}”
                        </blockquote>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <Badge tone={certaintyMeta(cell.certainty ?? "unknown").tone}>
                            {certaintyMeta(cell.certainty ?? "unknown").label}
                          </Badge>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
