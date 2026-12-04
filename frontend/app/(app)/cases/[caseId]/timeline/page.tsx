"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { EventDetailPanel } from "@/components/timeline/EventDetailPanel";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, processingMeta } from "@/lib/format";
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
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function observationsFor(
  group: TimelineGroup,
  lane: TimelineLane,
): TimelineObservation[] {
  return group.observations.filter(
    (item) => item.witness_id === lane.witness_id,
  );
}

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

type ParsedClock = { hour: number; minute: number; explicit: boolean };

function parseClock(text: string): ParsedClock | null {
  const lower = text.toLowerCase();

  const numeric = lower.match(/(\d{1,2}):(\d{2})/);
  if (numeric) {
    let hour = Number(numeric[1]);
    const minute = Number(numeric[2]);
    if (hour <= 12 && /pm|p\.m\./.test(lower)) hour += 12;
    else if (hour > 0 && hour < 12 && !/am|a\.m\./.test(lower)) hour += 12;
    return { hour, minute, explicit: true };
  }

  const ampm = lower.match(/(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/);
  if (ampm) {
    let hour = Number(ampm[1]);
    if (/pm/.test(ampm[2]) && hour < 12) hour += 12;
    if (/am/.test(ampm[2]) && hour === 12) hour = 0;
    return { hour, minute: 0, explicit: true };
  }

  const relative = lower.match(
    /\b(quarter|half|twenty[- ]?five|twenty|ten|five)\s+(to|past)\s+([a-z]+)\b/,
  );
  if (relative) {
    const hourWord = relative[3];
    const base = NUMBER_WORDS[hourWord];
    if (base === undefined) return null;
    const hour = base < 12 ? base + 12 : base;
    const word = relative[1].replace(/[- ]/g, "");
    const pastMinutes =
      word === "quarter"
        ? 15
        : word === "half"
          ? 30
          : word === "twentyfive"
            ? 25
            : word === "twenty"
              ? 20
              : word === "ten"
                ? 10
                : 5;
    if (relative[2] === "to") {
      return { hour: hour - 1, minute: 60 - pastMinutes, explicit: false };
    }
    return { hour, minute: pastMinutes, explicit: false };
  }

  const word = lower.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/,
  );
  if (!word) return null;
  const base = NUMBER_WORDS[word[1]];
  return { hour: base < 12 ? base + 12 : base, minute: 0, explicit: false };
}

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "at",
  "in",
  "on",
  "to",
  "from",
  "with",
  "and",
  "or",
  "for",
  "by",
  "as",
  "is",
  "was",
  "were",
  "be",
  "been",
  "being",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "he",
  "she",
  "they",
  "them",
  "his",
  "her",
  "their",
  "we",
  "our",
  "you",
  "your",
  "i",
  "my",
  "me",
  "not",
  "but",
  "then",
  "later",
  "just",
  "few",
  "short",
  "time",
  "minutes",
  "minute",
  "about",
  "around",
  "roughly",
  "approximately",
  "photo",
  "camera",
  "per",
  "went",
  "goes",
  "comes",
  "came",
  "arrives",
  "arrived",
  "during",
  "before",
  "after",
  "when",
  "while",
]);

function contentTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .map((word) => word.replace(/(?:s|es|ed|ing)$/, ""))
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word)),
  );
}

function overlapScore(reference: string, candidate: string): number {
  const ref = contentTokens(reference);
  const cand = contentTokens(candidate);
  let score = 0;
  for (const token of ref) {
    if (cand.has(token)) score += 1;
  }
  return score;
}

type DisplayReference = {
  direction: "before" | "after" | "during";
  text: string;
  offset: number;
};

function parseReference(label: string): DisplayReference | null {
  const match = label.match(
    /\b(?:a few minutes|shortly|just|immediately)?\s*(before|after|during|following|when)\s+(.+)/i,
  );
  if (!match) return null;
  const word = match[1].toLowerCase();
  const direction =
    word === "before"
      ? "before"
      : word === "after" || word === "following"
        ? "after"
        : "during";
  return {
    direction,
    text: match[2],
    offset: /a few minutes/i.test(label) ? 5 : 2,
  };
}

type TimedEntry = {
  group: TimelineGroup;
  sequence: number;
  witnessId: string;
  label: string;
  minutes: number | null;
  explicitTime: boolean;
  reference: DisplayReference | null;
};

type EstimatedGroup = {
  group: TimelineGroup;
  minutes: number;
  display: string;
  description: string;
  estimated: boolean;
};

function bestMatch(
  reference: string,
  entries: TimedEntry[],
  self: TimedEntry,
): TimedEntry | null {
  let best: TimedEntry | null = null;
  let bestScore = 0;
  for (const candidate of entries) {
    if (candidate === self) continue;
    const score = overlapScore(
      reference,
      `${candidate.group.event.title} ${candidate.group.event.summary}`,
    );
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return bestScore >= 1 ? best : null;
}

function estimateGroupTimes(groups: TimelineGroup[]): EstimatedGroup[] {
  const entries: TimedEntry[] = groups.map((group, index) => {
    const label = group.time_label || "";
    const parsed = parseClock(label);
    let minutes: number | null = null;

    if (parsed) {
      minutes = parsed.hour * 60 + parsed.minute;
      if (!/\d{1,2}:\d{2}/.test(label)) {
        if (/just before|\bbefore\b/i.test(label)) minutes -= 2;
        else if (/just after|\bafter\b/i.test(label)) minutes += 2;
      }
    }

    return {
      group,
      sequence: group.event.chronology_index ?? index + 1,
      witnessId: group.observations[0]?.witness_id ?? "unknown",
      label,
      minutes,
      explicitTime: parsed !== null && /\d{1,2}:\d{2}/.test(label),
      reference: minutes === null ? parseReference(label) : null,
    };
  });

  const byWitness = new Map<string, TimedEntry[]>();
  for (const entry of entries) {
    const list = byWitness.get(entry.witnessId) ?? [];
    list.push(entry);
    byWitness.set(entry.witnessId, list);
  }

  for (const list of byWitness.values()) {
    list.sort((a, b) => a.sequence - b.sequence);

    // Resolve “before/after/during <named event>” against the same witness’s
    // events. Several passes allow chains like “after X” where X is itself
    // “before Y”.
    for (let pass = 0; pass < 6; pass += 1) {
      let changed = false;
      for (const entry of list) {
        if (entry.minutes !== null || entry.reference === null) continue;
        const target = bestMatch(entry.reference.text, list, entry);
        if (target === null || target.minutes === null) continue;
        const delta =
          entry.reference.direction === "before"
            ? -entry.reference.offset
            : entry.reference.direction === "after"
              ? entry.reference.offset
              : 0;
        entry.minutes = target.minutes + delta;
        changed = true;
      }
      if (!changed) break;
    }

    // Anything still unresolved is placed between its nearest known neighbours
    // in the witness’s own sequence.
    for (let index = 0; index < list.length; index += 1) {
      const entry = list[index];
      if (entry.minutes !== null) continue;
      const prev = [...list.slice(0, index)]
        .reverse()
        .find((item) => item.minutes !== null);
      const next = list.slice(index + 1).find((item) => item.minutes !== null);

      if (prev && prev.minutes !== null && next && next.minutes !== null) {
        const span = Math.max(1, next.sequence - prev.sequence);
        entry.minutes =
          prev.minutes +
          ((next.minutes - prev.minutes) * (entry.sequence - prev.sequence)) / span;
      } else if (prev && prev.minutes !== null) {
        entry.minutes = prev.minutes + 2 * Math.max(1, entry.sequence - prev.sequence);
      } else if (next && next.minutes !== null) {
        entry.minutes = next.minutes - 2 * Math.max(1, next.sequence - entry.sequence);
      } else {
        entry.minutes = 22 * 60 + entry.sequence * 2;
      }
    }
  }

  return entries
    .map((entry) => {
      const minutes = Math.round(entry.minutes ?? 22 * 60);
      const hour = Math.floor(minutes / 60) % 24;
      const minute = ((minutes % 60) + 60) % 60;
      const display = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      const description = /^\d{1,2}:\d{2}/.test(entry.label.trim())
        ? entry.group.event.title
        : entry.label;
      const estimated =
        !entry.explicitTime ||
        /about|around|roughly|approximately|believe|just|before|after|later|during|when/i.test(
          entry.label,
        );
      return { group: entry.group, minutes, display, description, estimated };
    })
    .sort(
      (a, b) =>
        a.minutes - b.minutes ||
        (a.group.event.chronology_index ?? 0) - (b.group.event.chronology_index ?? 0),
    );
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
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, {
        token: session.token,
      }),
      apiFetch<Testimony[]>(`/cases/${caseId}/testimonies`, {
        token: session.token,
      }),
    ])
      .then(([loadedCase, loadedWitnesses, loadedTestimonies]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        setTestimonies(loadedTestimonies);
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load the case.",
          );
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
    if (!selectedEventId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedEventId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEventId]);

  useEffect(() => {
    if (!session || !caseItem) return;
    let active = true;
    Promise.resolve()
      .then(loadTimeline)
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load the timeline.",
          );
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
    const payload = JSON.stringify(
      { case: caseItem?.title, timeline },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${caseId}-timeline.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="w-full px-8 py-16 text-sm text-saddle">
        Loading timeline…
      </div>
    );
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
  const activeConflict =
    conflictGroups[configIndex % Math.max(conflictGroups.length, 1)] ?? null;
  const timedGroups = estimateGroupTimes(groups).sort((a, b) => a.minutes - b.minutes);
  const columnWidth = Math.round(220 * (zoom / 100));
  const gridMinWidth = 180 + timedGroups.length * columnWidth;
  const selectedGroup =
    groups.find((group) => group.event.id === selectedEventId) ?? null;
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
              <p className="text-xs text-on-surface-variant">
                {timeline?.version ? (
                  <>
                    Approved version{" "}
                    <span className="font-semibold text-on-surface">
                      V{timeline.version.number}
                    </span>
                    {timeline.version.approved_at
                      ? ` · approved ${formatDateTime(timeline.version.approved_at)}`
                      : ""}
                  </>
                ) : (
                  "No approved version yet"
                )}
                {isOperator && timeline?.proposed
                  ? " · showing proposed material for review"
                  : ""}
              </p>
            </div>
            <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
              <Link
                href={`/cases/${caseId}/present`}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[18px]">
                  slideshow
                </span>
                <span>Presentation view</span>
              </Link>
              {isOperator ? (
                <Link
                  href={`/cases/${caseId}/review`}
                  className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    fact_check
                  </span>
                  <span>Review queue</span>
                </Link>
              ) : null}
              <Link
                href={`/cases/${caseId}/versions`}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[18px]">
                  history
                </span>
                <span>Version history</span>
              </Link>
              <Link
                href={`/cases/${caseId}/comparison`}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[18px]">
                  compare_arrows
                </span>
                <span>Compare witnesses</span>
              </Link>
              <button
                type="button"
                onClick={exportTimeline}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-6 py-2 text-sm font-medium text-on-surface shadow-sm transition-all hover:bg-surface-container-high"
              >
                <span className="material-symbols-outlined text-[18px]">
                  ios_share
                </span>
                <span>Export timeline</span>
              </button>
              <button
                type="button"
                onClick={() => void loadTimeline()}
                className="flex cursor-pointer items-center gap-1 rounded-lg bg-oxblood px-6 py-2 text-sm font-medium text-on-primary shadow-sm transition-all hover:bg-primary"
              >
                <span className="material-symbols-outlined text-[18px]">
                  refresh
                </span>
                <span>Rebuild timeline</span>
              </button>
            </div>
          </div>
        </section>

        {error ? (
          <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
            {error}
          </div>
        ) : null}

        <section className="grid grid-cols-2 gap-6 rounded-xl bg-surface-container-lowest p-6 shadow-sm lg:grid-cols-4">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {String(lanes.length).padStart(2, "0")}
            </span>
            <span className="text-xs text-on-surface-variant">
              witnesses shown
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {String(groups.length).padStart(2, "0")}
            </span>
            <span className="text-xs text-on-surface-variant">
              mapped events
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-primary-container">
              {String(conflictGroups.length).padStart(2, "0")}
            </span>
            <span className="text-xs font-medium text-primary-container">
              open discrepancies
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {shortDate(lastLoaded)}
            </span>
            <span className="text-xs text-on-surface-variant">
              {timeline?.version ? `V${timeline.version.number}` : "draft"} ·
              last rebuilt
            </span>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface-container-low p-2">
          <div className="flex flex-wrap items-center gap-2">
            <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-lowest px-4 py-1.5 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container-high">
              <span>All dates</span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                expand_more
              </span>
            </button>
            <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-surface-container-lowest px-4 py-1.5 text-sm font-medium text-on-surface shadow-sm transition-colors hover:bg-surface-container-high">
              <span>
                Witnesses: {lanes.length} of {witnesses.length}
              </span>
              <span className="material-symbols-outlined text-[16px] text-on-surface-variant">
                expand_more
              </span>
            </button>
            {timeline?.proposed ? (
              <span className="px-2 py-1 text-xs text-on-surface-variant">
                Draft accounts included
              </span>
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
                <span className="material-symbols-outlined text-[16px]">
                  remove
                </span>
              </button>
              <span className="w-11 text-center text-[12px] text-on-surface">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((value) => Math.min(150, value + 10))}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[16px]">
                  add
                </span>
              </button>
            </div>
          </div>
        </section>

        {groups.length === 0 ? (
          <section className="rounded-xl border border-dashed border-tan bg-surface-container-lowest px-6 py-16 text-center">
            <p className="font-serif text-xl font-semibold text-on-surface">
              {isOperator
                ? "No timeline events yet"
                : "No approved timeline yet"}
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
            <div className="overflow-x-auto">
              <div
                className="min-w-full"
                style={{
                  minWidth: gridMinWidth,
                  display: "grid",
                  gridTemplateColumns: `180px repeat(${timedGroups.length}, minmax(${columnWidth}px, 1fr))`,
                }}
              >
                <div className="sticky left-0 z-20 border-b border-line bg-surface-container-low px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Witness / source
                </div>
                {timedGroups.map((timed) => (
                  <div
                    key={`head-${timed.group.event.id}`}
                    className="border-b border-l border-line bg-surface-container-low px-3 py-3"
                  >
                    <p className="font-mono text-sm font-semibold text-on-surface">
                      {timed.estimated ? "~" : ""}
                      {timed.display}
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-on-surface-variant">
                      {timed.description}
                    </p>
                  </div>
                ))}

                {lanes.map((lane, laneIndex) => {
                  const witness = witnessById.get(lane.witness_id);
                  const own = testimonies.filter(
                    (item) => item.witness_id === lane.witness_id,
                  );
                  const status = own[0]
                    ? processingMeta(own[0].processing_status)
                    : null;
                  return (
                    <div key={lane.witness_id} className="contents">
                      <div
                        className={`sticky left-0 z-10 flex items-center gap-2 border-b border-line px-4 py-4 ${
                          laneIndex % 2 === 1
                            ? "bg-surface-container-low"
                            : "bg-surface-container-lowest"
                        }`}
                      >
                        <span
                          className="h-8 w-1 shrink-0 rounded-full bg-saddle/60"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-on-surface">
                            {witness?.display_name ||
                              lane.display_name ||
                              lane.identifier}
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            {own[0]
                              ? `${own[0].id.slice(0, 5).toUpperCase()} · ${status?.label}`
                              : "No testimony"}
                          </p>
                        </div>
                      </div>

                      {timedGroups.map((timed) => {
                        const observations = observationsFor(timed.group, lane);
                        const conflict = timed.group.has_conflict;
                        const proposed = timed.group.proposed;
                        return (
                          <div
                            key={`${lane.witness_id}-${timed.group.event.id}`}
                            className={`border-b border-l border-line p-2 ${
                              laneIndex % 2 === 1
                                ? "bg-surface-container-low/40"
                                : ""
                            }`}
                          >
                            {observations.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedEventId(timed.group.event.id)
                                }
                                className={`flex h-full min-h-[104px] w-full flex-col justify-between rounded-lg border border-l-[3px] px-3 py-3 text-left transition-colors ${
                                  conflict
                                    ? "border-line border-l-primary-container bg-primary-fixed/50 hover:bg-primary-fixed/70"
                                    : proposed
                                      ? "border-line border-l-secondary bg-secondary-fixed/50 hover:bg-secondary-fixed/70"
                                      : "border-line border-l-tertiary bg-tertiary-fixed/40 hover:bg-tertiary-fixed/60"
                                }`}
                              >
                                <div>
                                  <p className="text-sm font-medium leading-5 text-on-surface">
                                    {timed.group.event.title}
                                  </p>
                                  <p className="mt-1 text-[11px] text-on-surface-variant">
                                    {observations[0].witness_identifier} ·{" "}
                                    {timed.display}
                                  </p>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-1">
                                  {conflict ? (
                                    <span className="rounded bg-primary-container px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-on-primary">
                                      Accounts differ
                                    </span>
                                  ) : null}
                                  {proposed ? (
                                    <span className="rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                                      Proposed
                                    </span>
                                  ) : null}
                                  {timed.group.has_video ? (
                                    <span className="rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                                      Video
                                    </span>
                                  ) : null}
                                </div>
                              </button>
                            ) : (
                              <div className="flex h-full min-h-[104px] items-center justify-center rounded-lg border border-dashed border-line/70 text-[10px] text-on-surface-variant/50">
                                Not observed
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="bg-surface-container-low px-6 py-2 text-xs text-on-surface-variant">
              All times local · Estimated times are shown with ~ and retain the
              witness&apos;s stated uncertainty.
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
                  {activeConflict.conflicts[0]?.description ||
                    activeConflict.event.title}
                </h2>
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <span className="text-xs text-on-surface-variant">
                  {(configIndex % conflictGroups.length) + 1} of{" "}
                  {conflictGroups.length} discrepancies
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setConfigIndex(
                        (value) =>
                          (value - 1 + conflictGroups.length) %
                          conflictGroups.length,
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      arrow_back
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfigIndex(
                        (value) => (value + 1) % conflictGroups.length,
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {activeConflict.observations.slice(0, 2).map((observation) => (
                <div
                  key={observation.id}
                  className="flex flex-col justify-between gap-4 rounded-xl bg-surface-container-low p-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="text-[12px] font-semibold text-tertiary">
                      {observation.witness_display_name ||
                        observation.witness_identifier}{" "}
                      · {observation.witness_identifier}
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
                      <span className="material-symbols-outlined text-[14px]">
                        north_east
                      </span>
                    </Link>
                  </div>
                </div>
              ))}
              <div className="flex flex-col justify-between gap-4 rounded-xl bg-primary-fixed/25 p-4">
                <div className="flex flex-col gap-1">
                  <div className="text-sm font-medium text-on-surface">
                    Suggested follow-up
                  </div>
                  <p className="text-sm text-on-surface-variant">
                    Compare the accounts against independent material and record
                    your review. Do not alter either witness statement directly.
                  </p>
                </div>
                <Link
                  href={`/cases/${caseId}/testimonies/${activeConflict.observations[0]?.testimony_id ?? ""}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary-container transition-colors hover:text-primary"
                >
                  <span>Assign review</span>
                  <span className="material-symbols-outlined text-[16px]">
                    arrow_forward
                  </span>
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
            A discrepancy is not a finding of false testimony. Corroborate with
            independent evidence and record your review.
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
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Event details"
            className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-parchment p-4 shadow-2xl"
          >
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
