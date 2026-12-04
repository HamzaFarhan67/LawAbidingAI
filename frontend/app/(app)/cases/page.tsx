"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, roleLabel } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary } from "@/types/api";

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

export default function CasesPage() {
  const { session } = useSession();
  const router = useRouter();
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [title, setTitle] = useState("");
  const [reference, setReference] = useState("C-2024-018");
  const [practice, setPractice] = useState("civil");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const isOperator = session?.user.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    apiFetch<CaseSummary[]>("/cases", { token: session.token })
      .then((data) => {
        if (active) setCases(data);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load cases.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return cases.filter((item) => {
      const matchesQuery =
        !term ||
        item.title.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term);
      const matchesStatus = !statusFilter || item.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [cases, query, statusFilter]);

  const witnessTotal = cases.reduce((sum, item) => sum + item.witness_count, 0);
  const pending = cases.filter((item) => item.status !== "active").length;

  function openDrawer() {
    setReference(caseRef(crypto.randomUUID()));
    setShowDrawer(true);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setCreating(true);
    setError(null);
    try {
      const created = await apiFetch<CaseSummary>("/cases", {
        method: "POST",
        token: session.token,
        body: { title: title.trim(), description: description.trim() },
      });
      setShowDrawer(false);
      setTitle("");
      setDescription("");
      router.push(`/cases/${created.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not create the case.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-8">
      <section className="mb-8" data-purpose="page-header">
        <div className="flex flex-col justify-between gap-6 border-b border-linen pb-6 md:flex-row md:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-saddle">
                Your Workspace
              </span>
              <span className="text-linen">/</span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-espresso/70">
                Master Repository
              </span>
            </div>
            <h1 className="font-serif text-4xl font-bold tracking-tight text-espresso lg:text-5xl">
              Case files
            </h1>
            <p className="mt-1 font-serif text-base italic text-saddle">
              Every detail. One clear picture.
            </p>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-1 sm:gap-4 md:pb-0">
            <div className="min-w-[125px] rounded-lg border border-linen bg-[#F3EADF] px-4 py-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-saddle">
                Active Cases
              </span>
              <span className="font-serif text-2xl font-bold text-espresso">
                {String(cases.length).padStart(2, "0")}
              </span>
            </div>
            <div className="min-w-[125px] rounded-lg border border-linen bg-[#F3EADF] px-4 py-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-saddle">
                Witnesses
              </span>
              <span className="font-serif text-2xl font-bold text-espresso">
                {String(witnessTotal).padStart(2, "0")}
              </span>
            </div>
            <div className="min-w-[125px] rounded-lg border border-linen bg-[#F3EADF] px-4 py-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-oxblood">
                Pending Review
              </span>
              <span className="font-serif text-2xl font-bold text-oxblood">
                {String(pending).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-saddle">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
              </svg>
            </div>
            <input
              className="w-full rounded-lg border border-linen bg-[#FAF5EE] py-2.5 pl-10 pr-4 text-sm text-espresso shadow-sm transition-all placeholder:text-saddle/60 focus:border-oxblood focus:bg-white focus:ring-1 focus:ring-oxblood"
              placeholder="Search cases, incident numbers, clients or jurisdictions..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[150px]">
              <select className="custom-select w-full appearance-none rounded-lg border border-linen bg-[#FAF5EE] px-3 py-2.5 text-xs font-medium text-espresso focus:border-oxblood focus:ring-1 focus:ring-oxblood">
                <option value="">All Practice Areas</option>
                <option value="civil">Civil Litigation</option>
                <option value="property">Property Law</option>
                <option value="employment">Employment</option>
                <option value="injury">Personal Injury</option>
                <option value="commercial">Commercial</option>
              </select>
            </div>
            <div className="relative min-w-[130px]">
              <select
                className="custom-select w-full appearance-none rounded-lg border border-linen bg-[#FAF5EE] px-3 py-2.5 text-xs font-medium text-espresso focus:border-oxblood focus:ring-1 focus:ring-oxblood"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="review">In Review</option>
                <option value="finalised">Finalised</option>
              </select>
            </div>
            {isOperator ? (
              <button
                type="button"
                onClick={openDrawer}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold tracking-wide text-parchment shadow-sm transition-all hover:bg-oxblood-dark hover:shadow active:scale-[0.99]"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 4v16m8-8H4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" />
                </svg>
                Add case
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <div className="mb-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      <section className="space-y-4">
        {loading ? (
          <div className="rounded-xl border border-linen bg-[#FAF5EE] px-6 py-16 text-center text-sm text-saddle">
            Loading case files…
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-linen bg-[#FAF5EE] px-6 py-16 text-center">
            <p className="font-serif text-xl font-semibold text-espresso">
              {cases.length === 0 ? "No case files yet" : "No cases match your search"}
            </p>
            <p className="mt-1 text-sm text-saddle">
              {cases.length === 0
                ? "Create a case to register witnesses and begin testimony intake."
                : "Try a different search term or filter."}
            </p>
            {isOperator && cases.length === 0 ? (
              <button
                type="button"
                onClick={openDrawer}
                className="mt-4 rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
              >
                Create the first case
              </button>
            ) : null}
          </div>
        ) : (
          visible.map((item) => {
            const inReview = item.status !== "active";
            return (
              <article
                key={item.id}
                className="group relative overflow-hidden rounded-xl border border-linen bg-[#FAF5EE] p-5 transition-all duration-200 hover:border-saddle/60 hover:shadow-card-hover lg:p-6"
              >
                <div className={`absolute bottom-0 left-0 top-0 w-1.5 ${inReview ? "bg-amber-600" : "bg-saddle"}`} />
                <div className="flex flex-col justify-between gap-6 pl-2 xl:flex-row xl:items-center">
                  <div className="min-w-[300px] flex-1">
                    <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
                      <span className="rounded border border-linen bg-linen/50 px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-espresso">
                        {caseRef(item.id)}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-saddle">
                        {item.status === "active" ? "Civil Litigation" : roleLabel(item.status)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          inReview
                            ? "border-amber-200 bg-amber-100/70 text-amber-900"
                            : "border-emerald-200 bg-emerald-100/70 text-emerald-900"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${inReview ? "bg-amber-600" : "bg-emerald-600"}`} />
                        {inReview ? "In Review" : "Active"}
                      </span>
                    </div>
                    <Link href={`/cases/${item.id}`}>
                      <h2 className="cursor-pointer font-serif text-2xl font-bold text-espresso transition-colors group-hover:text-oxblood">
                        {item.title}
                      </h2>
                    </Link>
                    <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs leading-relaxed text-saddle">
                      {item.description || "No description recorded for this matter."}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-y border-linen/70 py-3 sm:grid-cols-4 xl:border-x xl:border-y-0 xl:px-6 xl:py-0">
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-saddle">Witnesses</p>
                      <div className="mt-0.5 flex items-baseline gap-1">
                        <span className="font-serif text-xl font-bold text-espresso">
                          {String(item.witness_count).padStart(2, "0")}
                        </span>
                        <span className="text-[11px] text-saddle">linked</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-saddle">Statements</p>
                      <div className="mt-0.5 flex items-baseline gap-1">
                        <span className="font-serif text-xl font-bold text-oxblood">
                          {item.testimony_count}/{item.witness_count}
                        </span>
                        <span className="text-[11px] text-saddle">recorded</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-saddle">POV Timeline</p>
                      <div className="mt-0.5 flex items-baseline gap-1">
                        <span className="font-serif text-xl font-bold text-espresso">—</span>
                        <span className="text-[11px] text-saddle">events</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-saddle">Updated</p>
                      <p className="mt-1 text-xs font-medium text-espresso">
                        {formatDateTime(item.updated_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5">
                    {item.role === "operator" ? (
                      <Link
                        href={`/cases/${item.id}`}
                        className="flex items-center gap-1.5 rounded-lg border border-linen bg-linen/30 px-3 py-2 text-xs font-semibold text-saddle transition-colors hover:bg-linen/60 hover:text-espresso"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M12 4v16m8-8H4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                        </svg>
                        Add witness
                      </Link>
                    ) : null}
                    <Link
                      href={`/cases/${item.id}/timeline`}
                      className="rounded-lg border border-linen bg-linen/30 px-3 py-2 text-xs font-semibold text-saddle transition-colors hover:bg-linen/60 hover:text-espresso"
                    >
                      Timeline
                    </Link>
                    <Link
                      href={`/cases/${item.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-oxblood px-4 py-2 text-xs font-semibold text-parchment shadow-sm transition-all hover:bg-oxblood-dark"
                    >
                      Open Case
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      <section className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-linen pt-5 sm:flex-row">
        <div className="text-xs font-medium text-saddle">
          Showing <span className="font-semibold text-espresso">{visible.length}</span> of{" "}
          <span className="font-semibold text-espresso">{cases.length}</span> active and archived
          matters
        </div>
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          <button
            aria-label="Previous Page"
            disabled
            className="rounded-lg border border-linen p-2 text-saddle transition-colors hover:bg-linen/30 hover:text-espresso disabled:opacity-40"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            </svg>
          </button>
          <button className="flex h-8 w-8 items-center justify-center rounded-lg bg-oxblood text-xs font-semibold text-parchment shadow-sm">
            1
          </button>
          <button
            aria-label="Next Page"
            className="rounded-lg border border-linen p-2 text-saddle transition-colors hover:bg-linen/30 hover:text-espresso"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            </svg>
          </button>
        </nav>
      </section>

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
                  Add case
                </h2>
                <p className="mt-1 text-xs text-saddle">
                  Create a secure home for your case materials.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setShowDrawer(false)}
                className="rounded-lg p-1.5 text-saddle transition-colors hover:bg-linen/40 hover:text-[#3E2723] focus:outline-none"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                </svg>
              </button>
            </div>

            <form id="create-case" className="flex-1 space-y-5 overflow-y-auto px-6 py-5" onSubmit={handleCreate}>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-case-name">
                  Case name <span className="text-[#6B2C2C]">*</span>
                </label>
                <input
                  id="drawer-case-name"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] transition-all focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  type="text"
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Harbor Street incident"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-case-ref">
                  Case reference <span className="text-[#6B2C2C]">*</span>
                </label>
                <input
                  id="drawer-case-ref"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 font-mono text-sm text-[#3E2723] focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  type="text"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-practice-area">
                  Practice area <span className="text-[#6B2C2C]">*</span>
                </label>
                <select
                  id="drawer-practice-area"
                  className="custom-select w-full appearance-none rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#3E2723] transition-all focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  value={practice}
                  onChange={(event) => setPractice(event.target.value)}
                >
                  <option value="civil">Civil litigation</option>
                  <option value="property">Property law</option>
                  <option value="employment">Employment</option>
                  <option value="injury">Personal injury</option>
                  <option value="commercial">Commercial</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]" htmlFor="drawer-case-desc">
                  Case description
                </label>
                <textarea
                  id="drawer-case-desc"
                  className="w-full rounded-lg border border-[#D8C3A5] bg-[#FAF5EE] px-3.5 py-2.5 text-sm leading-relaxed text-[#3E2723] transition-all focus:border-[#6B2C2C] focus:bg-white focus:ring-1 focus:ring-[#6B2C2C]"
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Incident near the Harbor Street crossing on 18 October 2024. Initial witness accounts pending review."
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#3E2723]">
                  Initial case files
                </label>
                <div className="cursor-pointer rounded-xl border-2 border-dashed border-[#D8C3A5] bg-[#FAF5EE]/60 px-4 py-6 text-center transition-colors hover:border-[#6B2C2C]/60 hover:bg-[#FAF5EE]">
                  <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-linen/40 text-saddle">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                    </svg>
                  </div>
                  <p className="text-xs font-semibold text-[#3E2723]">
                    Drop files here, or <span className="text-[#6B2C2C] underline">browse</span>
                  </p>
                  <p className="mt-1 text-[11px] text-saddle">PDF, DOCX, JPG, PNG · Up to 50 MB per file</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 pt-1 text-xs text-saddle">
                <svg className="h-3.5 w-3.5 text-saddle" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                </svg>
                <span>
                  Access: <strong className="font-semibold text-[#3E2723]">Case team only</strong> ·{" "}
                  <span className="font-semibold text-[#6B2C2C]">Change</span>
                </span>
              </div>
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
                  form="create-case"
                  disabled={creating || !title.trim()}
                  className="rounded-lg bg-[#6B2C2C] px-5 py-2 text-xs font-semibold text-parchment shadow-sm transition-all hover:bg-[#552121] disabled:opacity-50"
                >
                  {creating ? "Creating…" : "Create case"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
