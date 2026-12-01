"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { AddTestimonyDrawer } from "@/components/testimony/AddTestimonyDrawer";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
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

function witnessStatus(testimonies: Testimony[]): { label: string; className: string; dot: string } {
  if (testimonies.length === 0) {
    return {
      label: "Not collected",
      className: "bg-surface-container-high text-secondary",
      dot: "bg-secondary",
    };
  }
  if (
    testimonies.some((item) =>
      ["completed", "ready_for_generation"].includes(item.processing_status),
    )
  ) {
    return {
      label: "Finalised",
      className: "bg-surface-container text-secondary",
      dot: "bg-secondary",
    };
  }
  if (
    testimonies.some((item) =>
      ["transcribing", "analysing", "analysed", "awaiting_clarification", "generating"].includes(
        item.processing_status,
      ),
    )
  ) {
    return {
      label: "Needs review",
      className: "bg-secondary-fixed text-on-secondary-fixed-variant",
      dot: "bg-on-secondary-container",
    };
  }
  return { label: "Draft", className: "bg-surface-container text-secondary", dot: "" };
}

export default function WitnessDirectoryPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();
  const router = useRouter();
  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showAddTestimony, setShowAddTestimony] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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
      })
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the case.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return witnesses
      .map((witness) => {
        const own = testimonies.filter((item) => item.witness_id === witness.id);
        return { witness, own, status: witnessStatus(own) };
      })
      .filter(({ witness, status }) => {
        const matchesQuery =
          !term ||
          witness.identifier.toLowerCase().includes(term) ||
          (witness.display_name ?? "").toLowerCase().includes(term);
        const matchesStatus = statusFilter === "all" || status.label.toLowerCase() === statusFilter;
        return matchesQuery && matchesStatus;
      });
  }, [witnesses, testimonies, query, statusFilter]);

  const readyCount = witnesses.filter((witness) =>
    testimonies.some((item) => item.witness_id === witness.id),
  ).length;

  async function handleAddWitness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<Witness>(`/cases/${caseId}/witnesses`, {
        method: "POST",
        token: session.token,
        body: { display_name: displayName.trim() || null },
      });
      setWitnesses((current) => [...current, created]);
      setDisplayName("");
      setShowDrawer(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not add the witness.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="mx-auto w-full max-w-7xl px-6 py-16 text-sm text-saddle">Loading witness directory…</div>;
  }

  if (!caseItem) {
    return (
      <div className="mx-auto w-full max-w-7xl px-6 py-8">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error ?? "Case not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="flex flex-col justify-between gap-6 pb-6 md:flex-row md:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-saddle">
            <span>Workspace</span>
            <span className="text-saddle/50">/</span>
            <Link href={`/cases/${caseId}`} className="transition-colors hover:text-oxblood">
              {caseRef(caseId)}
            </Link>
            <span className="text-saddle/50">/</span>
            <span className="font-semibold text-oxblood">Witnesses</span>
          </div>
          <div className="space-y-1">
            <h1 className="font-serif text-4xl font-bold tracking-tight text-espresso">
              Witness Directory
            </h1>
          </div>
        </div>
        {isOperator ? (
          <button
            type="button"
            onClick={() => setShowDrawer(true)}
            className="inline-flex items-center gap-2 rounded bg-oxblood px-4 py-2.5 text-sm font-semibold text-parchment shadow-sm transition-all hover:bg-oxblood-dark"
          >
            <span className="material-symbols-outlined text-lg leading-none">person_add</span>
            <span>Add witness</span>
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="mb-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      <div className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="relative overflow-hidden rounded-lg bg-surface-container-lowest p-6 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">
                Total witnesses
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl font-bold tracking-tight text-espresso">
                  {String(witnesses.length).padStart(2, "0")}
                </span>
                <span className="text-xs text-saddle">linked to this case</span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-saddle">
              <span className="material-symbols-outlined text-xl">groups</span>
            </div>
          </div>
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
            <div className="h-full w-full rounded-full bg-secondary" />
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg bg-surface-container-lowest p-6 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">
                Testimonies collected
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl font-bold tracking-tight text-espresso">
                  {String(testimonies.length).padStart(2, "0")}
                </span>
                <span className="text-xs text-saddle">of {witnesses.length} witnesses</span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-saddle">
              <span className="material-symbols-outlined text-xl">record_voice_over</span>
            </div>
          </div>
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
            <div
              className="h-full rounded-full bg-oxblood"
              style={{
                width: `${witnesses.length === 0 ? 0 : Math.round((testimonies.length / witnesses.length) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="relative overflow-hidden rounded-lg bg-surface-container-lowest p-6 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">
                Ready for reconstruction
              </p>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl font-bold tracking-tight text-espresso">
                  {String(readyCount).padStart(2, "0")}
                </span>
                <span className="text-xs text-saddle">with captured accounts</span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container text-saddle">
              <span className="material-symbols-outlined text-xl">view_in_ar</span>
            </div>
          </div>
          <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
            <div
              className="h-full rounded-full bg-secondary-container"
              style={{
                width: `${witnesses.length === 0 ? 0 : Math.round((readyCount / witnesses.length) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-saddle">
            search
          </span>
          <input
            className="w-full rounded bg-surface-container-lowest py-2.5 pl-10 pr-4 text-sm text-espresso shadow-sm transition placeholder:text-saddle/60 focus:outline-none focus:ring-2 focus:ring-oxblood"
            placeholder="Search by name, role, or docket ID..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="custom-select cursor-pointer rounded bg-surface-container-lowest py-2.5 pl-3.5 pr-8 text-sm text-espresso shadow-sm focus:outline-none focus:ring-2 focus:ring-oxblood"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="finalised">Finalised</option>
            <option value="needs review">Needs review</option>
            <option value="draft">Draft</option>
            <option value="not collected">Not collected</option>
          </select>
          <button className="inline-flex items-center gap-2 rounded bg-surface-container-lowest px-4 py-2.5 text-sm font-medium text-espresso shadow-sm transition hover:bg-surface-container-high">
            <span className="material-symbols-outlined text-lg leading-none">ios_share</span>
            <span>Export directory</span>
          </button>
        </div>
      </div>

      <div className="mb-6 overflow-hidden rounded-lg bg-surface-container-lowest shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-surface-container-high/60 text-[11px] uppercase tracking-wider text-saddle">
                <th className="px-6 py-3 font-semibold" scope="col">Witness</th>
                <th className="px-6 py-3 font-semibold" scope="col">Role / Relation</th>
                <th className="px-6 py-3 font-semibold" scope="col">Testimonies</th>
                <th className="px-6 py-3 font-semibold" scope="col">Review Status</th>
                <th className="px-6 py-3 font-semibold" scope="col">POV Video</th>
                <th className="py-3 pl-6 pr-6 text-right font-semibold" scope="col">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {rows.map(({ witness, own, status }) => {
                const profileHref = `/cases/${caseId}/witnesses/${witness.id}`;
                return (
                  <tr
                    key={witness.id}
                    onClick={() => router.push(profileHref)}
                    className="group cursor-pointer transition-colors hover:bg-surface-container-low"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-secondary-fixed/50 text-sm font-semibold text-on-secondary-fixed">
                          {initials(witness.display_name, witness.identifier)}
                        </div>
                        <div>
                          <span className="block font-semibold text-espresso transition-colors group-hover:text-oxblood">
                            {witness.display_name || "Unnamed witness"}
                          </span>
                          <span className="block font-serif text-[13px] text-saddle">
                            {witness.identifier} · Added {formatDateTime(witness.created_at)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-espresso">Witness</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-espresso">
                        <span className="material-symbols-outlined text-base text-saddle">audio_file</span>
                        <span>
                          {witness.testimony_count === 0
                            ? "No testimony"
                            : `${witness.testimony_count} testimony${witness.testimony_count === 1 ? "" : "ies"}`}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${status.className}`}
                      >
                        {status.dot ? <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} /> : null}
                        {status.label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {own.length > 0 ? (
                        <Link
                          href={`/cases/${caseId}/testimonies/${own[0].id}/video`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-oxblood"
                        >
                          <span className="material-symbols-outlined text-base">smart_display</span>
                          Open studio
                        </Link>
                      ) : (
                        <span className="text-xs text-saddle">Not ready</span>
                      )}
                    </td>
                    <td className="py-4 pl-6 pr-6 text-right">
                      <Link
                        href={profileHref}
                        onClick={(event) => event.stopPropagation()}
                        aria-label={`Open ${witness.display_name ?? witness.identifier}`}
                        className="inline-flex rounded-full p-2 text-saddle transition-colors group-hover:text-oxblood hover:bg-surface-container"
                      >
                        <span className="material-symbols-outlined">arrow_forward</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col items-center justify-between gap-3 border-t border-surface-container bg-surface-container-lowest px-6 py-4 text-xs text-saddle sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-espresso">{rows.length} witnesses</span>
            <span>·</span>
            <span>Last updated {formatDateTime(caseItem.updated_at)}</span>
          </div>
          <div className="flex items-center gap-1">
            <button className="rounded px-2.5 py-1 text-saddle disabled:opacity-30" disabled>
              <span className="material-symbols-outlined text-sm">chevron_left</span>
            </button>
            <span className="rounded bg-surface-container-high px-2 py-0.5 font-medium text-espresso">1</span>
            <button className="rounded px-2.5 py-1 text-saddle" disabled>
              <span className="material-symbols-outlined text-sm">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      

      <div className="mb-6 flex flex-col justify-between gap-4 rounded-lg bg-surface-container-high/60 p-6 shadow-sm md:flex-row md:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-xl text-oxblood">verified_user</span>
            <h2 className="font-serif text-xl font-semibold text-espresso">Keep the original on record.</h2>
          </div>
          <p className="text-sm text-saddle">
            Add a witness, then collect or upload their testimony before refinement and legal POV rendering.
          </p>
        </div>
        {isOperator ? (
          <button
            type="button"
            onClick={() => setShowAddTestimony(true)}
            className="inline-flex flex-shrink-0 items-center gap-2 rounded bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold text-oxblood shadow-sm transition hover:bg-surface"
          >
            <span className="material-symbols-outlined text-lg leading-none">add_circle</span>
            <span>Add testimony</span>
          </button>
        ) : null}
      </div>
      {showDrawer ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setShowDrawer(false)}
            className="fixed inset-0"
            style={{ backgroundColor: "rgba(62, 39, 35, 0.35)" }}
          />
          <aside className="relative z-10 flex h-full w-full flex-col justify-between overflow-hidden border-l border-[#D8C3A5] bg-[#FFFDF9] shadow-2xl sm:w-[480px]">
            <div className="flex items-start justify-between gap-4 border-b border-[#D8C3A5]/80 bg-[#FAF5EE]/60 px-6 py-5">
              <div>
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-saddle">
                  CASE MANAGEMENT
                </span>
                <h2 className="font-serif text-2xl font-bold leading-tight text-[#3E2723]">
                  Add witness
                </h2>
                <p className="mt-1 text-xs text-saddle">Connect a person and their account to this case.</p>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setShowDrawer(false)}
                className="rounded-lg p-1.5 text-saddle transition-colors hover:bg-linen/40 hover:text-[#3E2723]"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                </svg>
              </button>
            </div>

            <form id="create-witness" className="flex-1 space-y-5 overflow-y-auto px-6 py-5" onSubmit={handleAddWitness}>
              <div className="rounded-lg border border-linen bg-[#FAF5EE] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-saddle">LINKED CASE</p>
                <p className="mt-1 text-sm font-medium text-espresso">
                  {caseRef(caseId)} · {caseItem.title}
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-witness-name">
                  Full name <span className="text-[#6B2C2C]">*</span>
                </label>
                <input
                  id="drawer-witness-name"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] transition-all focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  required
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Nadia Patel"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-witness-role">
                  Role / relation <span className="text-[#6B2C2C]">*</span>
                </label>
                <select
                  id="drawer-witness-role"
                  className="custom-select w-full appearance-none rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  defaultValue="witness"
                >
                  <option value="witness">Witness</option>
                  <option value="eyewitness">Eyewitness</option>
                  <option value="resident">Resident</option>
                  <option value="shop-owner">Shop owner</option>
                  <option value="security">Security officer</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-witness-email">
                  Email address
                </label>
                <input
                  id="drawer-witness-email"
                  type="email"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  placeholder="nadia.patel@example.com"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-witness-phone">
                  Phone number
                </label>
                <input
                  id="drawer-witness-phone"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  placeholder="+44 7700 900123"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-witness-notes">
                  Private notes
                </label>
                <textarea
                  id="drawer-witness-notes"
                  rows={3}
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm leading-relaxed text-[#3E2723] focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  placeholder="Preferred contact: email. Available for an interview after 5 pm."
                />
              </div>
              <p className="text-[11px] text-saddle">Contact details are never sent to the video model.</p>
            </form>

            <div className="flex items-center justify-between gap-4 border-t border-[#D8C3A5]/80 bg-[#FAF5EE]/60 px-6 py-4">
              <span className="text-[11px] text-saddle">
                <span className="text-[#6B2C2C]">*</span> Required fields
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  className="rounded-lg border border-[#D8C3A5] bg-linen/30 px-4 py-2 text-xs font-semibold text-saddle transition-colors hover:bg-linen/60 hover:text-[#3E2723]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="create-witness"
                  disabled={saving || !displayName.trim()}
                  className="rounded-lg bg-[#6B2C2C] px-5 py-2 text-xs font-semibold text-parchment shadow-sm transition-all hover:bg-[#552121] disabled:opacity-50"
                >
                  {saving ? "Adding…" : "Add witness"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <AddTestimonyDrawer
        key={`${showAddTestimony}-${witnesses[0]?.id ?? "none"}`}
        open={showAddTestimony}
        onClose={() => setShowAddTestimony(false)}
        caseId={caseId}
        caseTitle={caseItem.title}
        witnesses={witnesses}
        token={session?.token ?? ""}
        defaultWitnessId={witnesses[0]?.id}
      />
    </div>
  );
}
