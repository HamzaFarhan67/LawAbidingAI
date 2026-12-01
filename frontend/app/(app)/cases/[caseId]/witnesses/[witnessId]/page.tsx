"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { AddTestimonyDrawer } from "@/components/testimony/AddTestimonyDrawer";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, processingMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary, Testimony, Witness } from "@/types/api";

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

function initials(name: string | null, identifier: string): string {
  if (!name) return identifier.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "W";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function WitnessProfilePage() {
  const params = useParams<{ caseId: string; witnessId: string }>();
  const { caseId, witnessId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witness, setWitness] = useState<Witness | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddTestimony, setShowAddTestimony] = useState(false);

  const isOperator = caseItem?.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
      apiFetch<Testimony[]>(`/cases/${caseId}/testimonies`, { token: session.token }),
    ])
      .then(([loadedCase, loadedWitnesses, loadedTestimonies]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        setTestimonies(loadedTestimonies);
        setWitness(loadedWitnesses.find((item) => item.id === witnessId) ?? null);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the witness.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session, witnessId]);

  if (loading) {
    return <div className="mx-auto w-full max-w-7xl px-6 py-16 text-sm text-saddle">Loading witness…</div>;
  }

  if (!caseItem || !witness) {
    return (
      <div className="mx-auto w-full max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error ?? "Witness not found."}
        </div>
        <Link href={`/cases/${caseId}`} className="mt-3 inline-block text-sm text-saddle underline underline-offset-2">
          Back to witness directory
        </Link>
      </div>
    );
  }

  const own = testimonies.filter((item) => item.witness_id === witness.id);
  const latest = own[0] ?? null;
  const ready = own.some((item) => ["completed", "ready_for_generation"].includes(item.processing_status));
  const name = witness.display_name || witness.identifier;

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
        <Link href={`/cases/${caseId}`} className="hover:text-oxblood">
          Witnesses
        </Link>
        <span className="text-saddle/50">/</span>
        <span className="font-semibold text-oxblood">{witness.identifier}</span>
      </div>

      <div className="flex flex-col justify-between gap-6 border-b border-linen pb-6 md:flex-row md:items-end">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-secondary-fixed font-serif text-xl font-semibold text-on-secondary-fixed">
            {initials(witness.display_name, witness.identifier)}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">Witness profile</p>
            <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-espresso">{name}</h1>
            <p className="mt-1 text-sm text-saddle">
              {witness.identifier} · Added {formatDateTime(witness.created_at)} · {caseItem.title}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/cases/${caseId}`}
            className="inline-flex items-center gap-2 rounded-lg border border-linen bg-[#FAF5EE] px-4 py-2.5 text-sm font-semibold text-saddle transition-colors hover:bg-linen/40 hover:text-espresso"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Directory
          </Link>
          {isOperator ? (
            <button
              type="button"
              onClick={() => setShowAddTestimony(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-linen bg-[#FAF5EE] px-4 py-2.5 text-sm font-semibold text-oxblood transition-colors hover:bg-linen/40"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Add testimony
            </button>
          ) : null}
          {latest ? (
            <Link
              href={`/cases/${caseId}/testimonies/${latest.id}`}
              className="inline-flex items-center gap-2 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment shadow-sm transition-colors hover:bg-oxblood-dark"
            >
              <span className="material-symbols-outlined text-[18px]">folder_open</span>
              Go to testimonies
            </Link>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-lg bg-surface-container-lowest p-6 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Testimonies</p>
          <p className="mt-2 font-serif text-4xl font-bold text-espresso">
            {String(own.length).padStart(2, "0")}
          </p>
          <p className="mt-1 text-xs text-saddle">collected for this witness</p>
        </div>
        <div className="rounded-lg bg-surface-container-lowest p-6 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">Account status</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface-container px-3 py-1 text-sm font-semibold text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
            {own.length === 0 ? "Not collected" : ready ? "Finalised" : "In review"}
          </p>
          <p className="mt-2 text-xs text-saddle">Source records preserved</p>
        </div>
        <div className="rounded-lg bg-surface-container-lowest p-6 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">POV studio</p>
          <p className="mt-2 font-serif text-2xl font-semibold text-espresso">
            {latest ? "Available" : "Not ready"}
          </p>
          {latest ? (
            <Link
              href={`/cases/${caseId}/testimonies/${latest.id}/video`}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-oxblood hover:underline"
            >
              Open studio
              <span className="material-symbols-outlined text-[14px]">north_east</span>
            </Link>
          ) : (
            <p className="mt-2 text-xs text-saddle">Collect a testimony first.</p>
          )}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-xl font-semibold text-espresso">Testimonies</h2>
            <span className="text-xs text-saddle">{own.length} account{own.length === 1 ? "" : "s"}</span>
          </div>

          {own.length === 0 ? (
            <div className="rounded-xl border border-dashed border-linen bg-[#FAF5EE] px-6 py-12 text-center">
              <p className="font-serif text-lg font-semibold text-espresso">No testimony collected</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-saddle">
                Capture {name}&apos;s account to begin transcription, clarification and the POV studio.
              </p>
              {isOperator ? (
                <button
                  type="button"
                  onClick={() => setShowAddTestimony(true)}
                  className="mt-4 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
                >
                  Add testimony
                </button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg bg-surface-container-lowest shadow-sm">
              {own.map((testimony, index) => {
                const status = processingMeta(testimony.processing_status);
                return (
                  <Link
                    key={testimony.id}
                    href={`/cases/${caseId}/testimonies/${testimony.id}`}
                    className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-container-low ${
                      index < own.length - 1 ? "border-b border-surface-container" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-espresso">
                        T-{testimony.id.slice(0, 3).toUpperCase()} · {witness.identifier}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-saddle">
                        {testimony.effective_transcript || "Audio only"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-saddle">{formatDateTime(testimony.submitted_at)}</span>
                      <span className="rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-secondary">
                        {status.label}
                      </span>
                      <span className="material-symbols-outlined text-[18px] text-saddle">arrow_forward</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl bg-surface-container-low p-5 shadow-sm">
            <h2 className="font-serif text-lg font-semibold text-espresso">Witness record</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-saddle">Identifier</dt>
                <dd className="font-mono text-espresso">{witness.identifier}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-saddle">Display name</dt>
                <dd className="text-right text-espresso">{witness.display_name || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-saddle">Added</dt>
                <dd className="text-right text-espresso">{formatDateTime(witness.created_at)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-saddle">Testimonies</dt>
                <dd className="text-espresso">{witness.testimony_count}</dd>
              </div>
            </dl>
          </div>
          <div className="rounded-xl bg-surface-container-low p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-primary">Source integrity</p>
            <p className="mt-2 text-xs leading-5 text-secondary">
              Original audio and transcripts are preserved. Corrections append versions and never
              replace the original account.
            </p>
          </div>
        </aside>
      </div>

      <AddTestimonyDrawer
        key={`${showAddTestimony}-${witness.id}`}
        open={showAddTestimony}
        onClose={() => setShowAddTestimony(false)}
        caseId={caseId}
        caseTitle={caseItem.title}
        witnesses={witnesses}
        token={session?.token ?? ""}
        defaultWitnessId={witness.id}
      />
    </div>
  );
}
