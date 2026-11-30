"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { EventDetailPanel } from "@/components/timeline/EventDetailPanel";
import { ApiError, apiFetch } from "@/lib/api";
import { processingMeta } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  CaseSummary,
  Testimony,
  TimelineGroup,
  TimelineLane,
  TimelineObservation,
  TimelineResponse,
  Witness,
} from "@/types/api";

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

function shortDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short" }).format(date);
}

function observationsFor(group: TimelineGroup, lane: TimelineLane): TimelineObservation[] {
  return group.observations.filter((item) => item.witness_id === lane.witness_id);
}

export default function TimelinePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [configIndex, setConfigIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastLoaded, setLastLoaded] = useState<string | null>(null);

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
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the case.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  const loadTimeline = useCallback(async () => {
    if (!session || !caseItem) return;
    const loaded = await apiFetch<TimelineResponse>(
      `/cases/${caseId}/timeline?view=combined&include_proposed=${isOperator ? "true" : "false"}`,
      { token: session.token },
    );
    setTimeline(loaded);
    setLastLoaded(new Date().toISOString());
  }, [caseId, session, caseItem, isOperator]);

  useEffect(() => {
    if (!session || !caseItem) return;
    let active = true;
    Promise.resolve()
      .then(loadTimeline)
      .catch((caught) => {
        if (active) setError(caught instanceof ApiError ? caught.message : "Could not load the timeline.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadTimeline, session, caseItem]);

  function exportTimeline() {
    if (!timeline) return;
    const payload = JSON.stringify({ case: caseItem?.title, timeline }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${caseId}-timeline.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <div className="w-full px-8 py-16 text-sm text-saddle">Loading timeline…</div>;
  }

  if (!caseItem) {
    return (
      <div className="mx-auto w-full max-w-3xl px-6 py-8">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error ?? "Case not found."}
        </div>
      </div>
    );
  }

  const groups = timeline?.groups ?? [];
  const lanes = timeline?.lanes ?? [];
  const conflictGroups = groups.filter((group) => group.has_conflict);
  const activeConflict = conflictGroups[configIndex % Math.max(conflictGroups.length, 1)] ?? null;
  const selectedGroup = groups.find((group) => group.event.id === selectedEventId) ?? null;
  const witnessById = new Map(witnesses.map((item) => [item.id, item]));

  return (
    <div className="flex w-full flex-col">
      <div className="flex w-full flex-col gap-6 px-8 pb-10 pt-6">
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-1 text-[11px] uppercase tracking-widest text-on-surface-variant">
            <span>WORKSPACE</span>
            <span>/</span>
            <span>{caseRef(caseId)}</span>
            <span>/</span>
            <span className="text-primary-container">TIMELINE</span>
          </div>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="flex flex-col gap-1">
              <h1 className="font-serif text-[48px] font-medium leading-[56px] tracking-tight text-on-surface">
                The bigger picture
              </h1>
              <p className="text-base text-on-surface-variant">
                Compare accounts in time. Trace every event to its source.
              </p>
            </div>
            <div className="flex flex-shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={exportTimeline}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[18px]">ios_share</span>
                <span>Export timeline</span>
              </button>
              <button
                type="button"
                onClick={() => void loadTimeline()}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-oxblood px-6 py-2 text-sm font-medium text-on-primary shadow-sm transition-all hover:bg-primary"
              >
                <span className="material-symbols-outlined text-[18px]">refresh</span>
                <span>Rebuild timeline</span>
              </button>
            </div>
          </div>
        </section>

        {error ? (
          <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">{error}</div>
        ) : null}

        <section className="grid grid-cols-2 gap-6 rounded-xl bg-surface-container-lowest p-6 shadow-sm lg:grid-cols-4">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {String(lanes.length).padStart(2, "0")}
            </span>
            <span className="text-xs text-on-surface-variant">witnesses shown</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {String(groups.length).padStart(2, "0")}
            </span>
            <span className="text-xs text-on-surface-variant">mapped events</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-primary-container">
              {String(conflictGroups.length).padStart(2, "0")}
            </span>
            <span className="text-xs font-medium text-primary-container">open discrepancies</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {shortDate(lastLoaded)}
            </span>
            <span className="text-xs text-on-surface-variant">
              {timeline?.version ? `V${timeline.version.number}` : "draft"} · last rebuilt
            </span>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface-container-low p-2">
          <div className="flex flex-wrap items-center gap-2">
            <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-lowest px-4 py-1.5 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container-high">
              <span>All dates</span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
            </button>
            <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-lowest px-4 py-1.5 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container-high">
              <span>Witnesses: {lanes.length} of {witnesses.length}</span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant">expand_more</span>
            </button>
            {timeline?.proposed ? (
              <span className="px-2 py-1 text-xs text-on-surface-variant">Draft accounts included</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-4 text-[12px] text-on-surface-variant">
              <div className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-tertiary" />
                <span>Finalised</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-secondary" />
                <span>Draft</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-primary-container" />
                <span>Discrepancy</span>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-surface-container-lowest px-2 py-1 shadow-sm">
              <button
                type="button"
                onClick={() => setZoom((value) => Math.max(70, value - 10))}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">remove</span>
              </button>
              <span className="w-11 text-center text-[12px] text-on-surface">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(150, value + 10))}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
              </button>
            </div>
          </div>
        </section>

        {groups.length === 0 ? (
          <section className="rounded-xl border border-dashed border-tan bg-surface-container-lowest px-6 py-16 text-center">
            <p className="font-serif text-xl font-semibold text-on-surface">
              {isOperator ? "No timeline events yet" : "No approved timeline yet"}
            </p>
            <p className="mx-auto mt-1 max-w-lg text-sm text-saddle">
              {isOperator
                ? "Open a testimony, extract its events, then return here. Proposed events are visible to operators before approval."
                : "Proposed events are waiting for operator review. Approved events will appear here once a timeline update is approved."}
            </p>
            {isOperator ? (
              <Link
                href={`/cases/${caseId}/testimonies`}
                className="mt-4 inline-block rounded bg-oxblood px-5 py-2 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
              >
                Open testimonies
              </Link>
            ) : null}
          </section>
        ) : (
          <section className="flex flex-col overflow-hidden rounded-xl bg-surface-container-lowest shadow-sm">
            <div className="grid grid-cols-12 items-center bg-surface-container-low px-6 py-4">
              <div className="col-span-4 text-[11px] uppercase tracking-wider text-on-surface-variant md:col-span-3">
                WITNESS / SOURCE
              </div>
              <div className="col-span-8 grid grid-cols-5 text-[11px] text-on-surface-variant md:col-span-9">
                {[0, 1, 2, 3, 4].map((slot) => {
                  const group = groups[Math.floor((slot / 5) * groups.length)] ?? groups[0];
                  return (
                    <span key={slot} className={slot === 4 ? "text-right" : ""}>
                      {group?.time_label ?? "—"}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="relative flex flex-col">
              <div className="pointer-events-none absolute bottom-0 left-[48%] right-[6%] top-0 hidden bg-primary-fixed/20 md:block" />
              {lanes.map((lane, laneIndex) => {
                const witness = witnessById.get(lane.witness_id);
                const own = testimonies.filter((item) => item.witness_id === lane.witness_id);
                const status = own[0] ? processingMeta(own[0].processing_status) : null;
                return (
                  <div
                    key={lane.witness_id}
                    className={`relative z-10 grid grid-cols-12 items-center px-6 py-4 transition-colors hover:bg-surface-container-low/70 ${
                      laneIndex % 2 === 1 ? "bg-surface-container-low/40" : ""
                    }`}
                  >
                    <div className="col-span-4 min-w-0 pr-4 md:col-span-3">
                      <div className="truncate text-sm font-medium text-on-surface">
                        {witness?.display_name || lane.display_name || lane.identifier}
                      </div>
                      <div className="text-xs text-on-surface-variant">
                        {own[0] ? `${own[0].id.slice(0, 5).toUpperCase()} · ${status?.label}` : "No testimony"}
                      </div>
                    </div>
                    <div className="relative col-span-8 flex h-14 items-center md:col-span-9">
                      {groups.map((group, groupIndex) => {
                        const observations = observationsFor(group, lane);
                        if (observations.length === 0) return null;
                        const left = groups.length <= 1 ? 10 : 4 + (groupIndex / (groups.length - 1)) * 72;
                        const width = Math.max(18, Math.min(30, 88 / groups.length));
                        const conflict = group.has_conflict;
                        const blockClass = conflict
                          ? "bg-primary-fixed/70 text-on-primary-fixed"
                          : group.proposed
                            ? "bg-secondary-fixed/70 text-on-secondary-fixed"
                            : "bg-tertiary-fixed/60 text-on-tertiary-fixed";
                        const barClass = conflict
                          ? "bg-primary-container"
                          : group.proposed
                            ? "bg-secondary"
                            : "bg-tertiary";
                        return (
                          <button
                            key={group.event.id}
                            type="button"
                            onClick={() => setSelectedEventId(group.event.id)}
                            className={`absolute flex items-center gap-2 overflow-hidden rounded-lg px-3 py-1 text-left shadow-sm ${blockClass}`}
                            style={{ left: `${left}%`, width: `${width}%`, minWidth: 155, transform: `scale(${zoom / 100})`, transformOrigin: "left center" }}
                          >
                            <span className={`h-full min-h-[28px] w-1 flex-shrink-0 self-stretch rounded-full ${barClass}`} />
                            <span className="min-w-0">
                              <span className="flex items-center gap-1 truncate text-sm font-medium">
                                {group.event.title}
                                {conflict ? <span className="material-symbols-outlined text-[14px]">flag</span> : null}
                              </span>
                              <span className="block truncate text-xs opacity-80">
                                {group.time_label} · {observations[0].witness_identifier}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-surface-container-low px-6 py-2 text-xs text-on-surface-variant">
              All times local · Approximate times retain the witness&apos;s stated uncertainty.
            </div>
          </section>
        )}

        {activeConflict ? (
          <section className="flex flex-col gap-6 rounded-xl bg-surface-container-lowest p-6 shadow-md">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-4">
                <span className="rounded-lg bg-tertiary-fixed px-2 py-1 text-[11px] uppercase tracking-wider text-on-tertiary-fixed-variant">
                  REQUIRES REVIEW
                </span>
                <h2 className="font-serif text-2xl font-semibold text-on-surface">
                  {activeConflict.conflicts[0]?.description || activeConflict.event.title}
                </h2>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <span className="text-xs text-on-surface-variant">
                  {(configIndex % conflictGroups.length) + 1} of {conflictGroups.length} discrepancies
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setConfigIndex((value) => (value - 1 + conflictGroups.length) % conflictGroups.length)
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigIndex((value) => (value + 1) % conflictGroups.length)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {activeConflict.observations.slice(0, 2).map((observation) => (
                <div key={observation.id} className="flex flex-col justify-between gap-4 rounded-xl bg-surface-container-low p-4">
                  <div className="flex flex-col gap-2">
                    <div className="text-[12px] font-semibold text-tertiary">
                      {observation.witness_display_name || observation.witness_identifier} ·{" "}
                      {observation.witness_identifier}
                    </div>
                    <p className="font-serif text-[15px] italic leading-6 text-on-surface">
                      “{observation.excerpt}”
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-on-surface-variant">
                    <span>{humanizeObservation(observation.certainty)}</span>
                    <span>·</span>
                    <Link
                      href={`/cases/${caseId}/testimonies/${observation.testimony_id}`}
                      className="flex items-center gap-1 text-on-surface transition-colors hover:text-primary-container"
                    >
                      <span>Open source</span>
                      <span className="material-symbols-outlined text-[14px]">north_east</span>
                    </Link>
                  </div>
                </div>
              ))}
              <div className="flex flex-col justify-between gap-4 rounded-xl bg-primary-fixed/25 p-4">
                <div className="flex flex-col gap-1">
                  <div className="text-sm font-medium text-on-surface">Suggested follow-up</div>
                  <p className="text-sm text-on-surface-variant">
                    Compare the accounts against independent material and record your review. Do not
                    alter either witness statement directly.
                  </p>
                </div>
                <Link
                  href={`/cases/${caseId}/testimonies/${activeConflict.observations[0]?.testimony_id ?? ""}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary-container transition-colors hover:text-primary"
                >
                  <span>Assign review</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </Link>
              </div>
            </div>
          </section>
        ) : groups.length > 0 ? (
          <div className="rounded-md border border-tan bg-sunken px-5 py-4 text-sm text-ink/80">
            No open discrepancies across the mapped accounts.
          </div>
        ) : null}

        <footer className="pt-1">
          <p className="text-xs text-on-surface-variant">
            A discrepancy is not a finding of false testimony. Corroborate with independent evidence
            and record your review.
          </p>
        </footer>
      </div>

      {selectedGroup ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close details"
            onClick={() => setSelectedEventId(null)}
            className="fixed inset-0 bg-espresso/30"
          />
          <aside className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-parchment p-4 shadow-2xl">
            <EventDetailPanel
              caseId={caseId}
              group={selectedGroup}
              token={session?.token ?? ""}
              onClose={() => setSelectedEventId(null)}
            />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function humanizeObservation(value: string): string {
  return value.replaceAll("_", " ");
}
