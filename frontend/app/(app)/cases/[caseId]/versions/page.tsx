"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Breadcrumb } from "@/components/approvals/Breadcrumb";
import { EmptyState, ErrorNote, Spinner } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { VersionSummary } from "@/types/api";

export default function VersionHistoryPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    apiFetch<VersionSummary[]>(`/cases/${caseId}/timeline/versions`, { token: session.token })
      .then((loaded) => {
        if (active) setVersions(loaded);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load version history.");
        }
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <Breadcrumb caseId={caseId} trail={[{ label: "History" }]} />

      <div className="flex flex-col justify-between gap-4 border-b border-linen pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            Version history
          </p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">
            Approved timeline versions
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-saddle">
            Each version is a read-only record of the approved timeline at the moment an
            operator approved an update. Earlier versions never change.
          </p>
        </div>
        <Link
          href={`/cases/${caseId}/timeline`}
          className="inline-flex items-center gap-2 rounded-lg border border-linen bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold text-oxblood hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]">timeline</span>
          Current timeline
        </Link>
      </div>

      <div className="mt-6">
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : versions === null ? (
          <Spinner label="Loading versions" />
        ) : versions.length === 0 ? (
          <EmptyState
            title="No approved versions yet"
            description="A version is created each time an operator approves a timeline update."
          />
        ) : (
          <ol className="space-y-3">
            {versions.map((version) => (
              <li key={version.id}>
                <Link
                  href={`/cases/${caseId}/versions/${version.id}`}
                  className="flex flex-col gap-2 rounded-xl border border-linen bg-surface-container-lowest p-5 shadow-sm transition-colors hover:border-oxblood/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-oxblood md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-start gap-4">
                    <span className="font-serif text-3xl font-semibold text-oxblood">
                      V{version.version_number}
                    </span>
                    <div>
                      <p className="text-sm text-on-surface">{version.change_summary}</p>
                      <p className="mt-1 text-xs text-saddle">
                        Approved by {version.approved_by_name ?? "an operator"} ·{" "}
                        {formatDateTime(version.approved_at)}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-saddle">
                    {version.counts.events} events · {version.counts.observations} observations ·{" "}
                    {version.counts.conflicts} conflicts
                  </p>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
