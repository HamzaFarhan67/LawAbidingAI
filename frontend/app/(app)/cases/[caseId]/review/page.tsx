"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Breadcrumb } from "@/components/approvals/Breadcrumb";
import { UpdateStatusBadge, countsLine } from "@/components/approvals/ApprovalSummary";
import { EmptyState, ErrorNote, Notice, Spinner } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary, UpdateSummary } from "@/types/api";

interface QueueState {
  caseItem: CaseSummary;
  pending: UpdateSummary[];
  decided: UpdateSummary[];
}

export default function ReviewQueuePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [state, setState] = useState<QueueState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    (async () => {
      try {
        const caseItem = await apiFetch<CaseSummary>(`/cases/${caseId}`, {
          token: session.token,
        });
        if (caseItem.role !== "operator") {
          if (active) setState({ caseItem, pending: [], decided: [] });
          return;
        }
        const [pending, all] = await Promise.all([
          apiFetch<UpdateSummary[]>(`/cases/${caseId}/updates/pending`, {
            token: session.token,
          }),
          apiFetch<UpdateSummary[]>(`/cases/${caseId}/updates`, { token: session.token }),
        ]);
        if (!active) return;
        setState({
          caseItem,
          pending,
          decided: all
            .filter((item) => item.status === "approved" || item.status === "rejected")
            .slice(0, 10),
        });
      } catch (caught) {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the review queue.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [caseId, session]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <ErrorNote>{error}</ErrorNote>
      </div>
    );
  }
  if (!state) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <Spinner label="Loading review queue" />
      </div>
    );
  }

  const isOperator = state.caseItem.role === "operator";

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <Breadcrumb caseId={caseId} trail={[{ label: "Review" }]} />

      <div className="flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            Review queue
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">
            Proposed timeline updates
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-saddle">
            Nothing enters the approved timeline until you approve it. Each approval creates a
            new numbered version.
          </p>
        </div>
        <Link
          href={`/cases/${caseId}/versions`}
          className="inline-flex items-center gap-2 rounded-lg border border-linen bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold text-oxblood hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]">history</span>
          Version history
        </Link>
      </div>

      {!isOperator ? (
        <div className="mt-6">
          <Notice>
            Review is limited to case operators. You can read the approved timeline and its
            version history.
          </Notice>
        </div>
      ) : (
        <>
          <section className="mt-6" aria-labelledby="pending-heading">
            <h2 id="pending-heading" className="font-serif text-xl font-semibold text-on-surface">
              Awaiting review
            </h2>
            {state.pending.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="No updates awaiting review"
                  description="Extract and correlate events from a testimony to propose a timeline update."
                  action={
                    <Link
                      href={`/cases/${caseId}/testimonies`}
                      className="rounded bg-oxblood px-4 py-2 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
                    >
                      Open testimonies
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="mt-3 space-y-3">
                {state.pending.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/cases/${caseId}/review/${item.id}`}
                      className="block rounded-xl border border-linen bg-surface-container-lowest p-5 shadow-sm transition-colors hover:border-oxblood/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxblood"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-espresso">
                            {item.witness_identifier ?? "Witness"}
                          </span>
                          <UpdateStatusBadge status={item.status} />
                          {item.requires_correlation ? (
                            <span className="text-[11px] text-saddle">Correlation needed</span>
                          ) : null}
                          {item.last_error ? (
                            <span className="text-[11px] text-oxblood">Last approval failed</span>
                          ) : null}
                        </div>
                        <span className="text-xs text-saddle">
                          Proposed {formatDateTime(item.created_at)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-on-surface">{countsLine(item.counts)}</p>
                      <p className="mt-1 text-xs text-saddle">{item.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {state.decided.length > 0 ? (
            <section className="mt-10" aria-labelledby="decided-heading">
              <h2 id="decided-heading" className="font-serif text-xl font-semibold text-on-surface">
                Recent decisions
              </h2>
              <ul className="mt-3 divide-y divide-linen rounded-xl border border-linen bg-surface-container-lowest">
                {state.decided.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-espresso">
                        {item.witness_identifier ?? "Witness"}
                      </span>
                      <UpdateStatusBadge status={item.status} />
                      {item.version_number ? (
                        <span className="text-xs text-saddle">V{item.version_number}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-saddle">
                      <span>
                        {item.reviewed_by_name ?? "Operator"}
                        {item.reviewed_at ? ` · ${formatDateTime(item.reviewed_at)}` : ""}
                      </span>
                      <Link
                        href={`/cases/${caseId}/review/${item.id}`}
                        className="font-semibold text-oxblood hover:underline"
                      >
                        View
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
