"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AuthenticatedVideo } from "@/components/media/AuthenticatedMedia";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary, TimelineGroup, TimelineResponse } from "@/types/api";

function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

function certaintyLabel(value: string): string {
  return value.replaceAll("_", " ");
}

function focusIsEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;
}

export default function PresentationPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const [loadedCase, loadedTimeline] = await Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<TimelineResponse>(
        `/cases/${caseId}/timeline?view=combined&presentation=true`,
        { token: session.token },
      ),
    ]);
    setCaseItem(loadedCase);
    setTimeline(loadedTimeline);
  }, [caseId, session]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.resolve()
      .then(load)
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Could not load the presentation view.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, session]);

  const groups = useMemo(() => timeline?.groups ?? [], [timeline]);
  const total = groups.length;
  const current: TimelineGroup | null = total > 0 ? groups[Math.min(index, total - 1)] : null;
  const atStart = index <= 0;
  const atEnd = index >= total - 1;

  const go = useCallback(
    (delta: number) => {
      setIndex((value) => Math.max(0, Math.min(total - 1, value + delta)));
    },
    [total],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (focusIsEditable(event.target)) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        go(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        go(-1);
      } else if (event.key === "Home") {
        event.preventDefault();
        setIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setIndex(Math.max(0, total - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, total]);

  if (loading) {
    return (
      <div className="grid flex-1 place-items-center px-6 py-24 text-sm text-saddle">
        Preparing presentation…
      </div>
    );
  }

  if (error && !caseItem) {
    return (
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <div className="rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pb-10 pt-8">
      <header className="flex flex-col justify-between gap-4 border-b border-linen pb-5 md:flex-row md:items-end">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[11px] uppercase tracking-widest text-saddle">
            {caseRef(caseId)} · Presentation
          </span>
          <h1 className="font-serif text-4xl font-semibold leading-tight text-espresso">
            {caseItem?.title ?? timeline?.case.title ?? "Case presentation"}
          </h1>
          <p className="max-w-2xl text-sm text-saddle">
            A chronological record of approved events and cleared illustrative clips. Accounts
            remain attributed to the witness who described them.
          </p>
        </div>
        <div className="text-left md:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-saddle">
            Timeline version
          </p>
          <p className="font-serif text-xl font-semibold text-espresso">
            {timeline?.version ? `V${timeline.version.number}` : "Not approved"}
          </p>
          {timeline?.version?.approved_at ? (
            <p className="text-[11px] text-saddle">
              Approved {formatDateTime(timeline.version.approved_at)}
            </p>
          ) : null}
        </div>
      </header>

      {error ? (
        <div className="mt-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}

      {total === 0 ? (
        <section className="mt-10 flex flex-col items-center rounded-xl border border-dashed border-tan bg-surface-container-lowest px-8 py-20 text-center">
          <span className="material-symbols-outlined text-4xl text-saddle">slideshow</span>
          <h2 className="mt-3 font-serif text-2xl font-semibold text-espresso">
            No approved presentation material yet
          </h2>
          <p className="mt-2 max-w-lg text-sm text-saddle">
            Approved events and presentation-cleared illustrative clips appear here. An operator
            must approve the timeline update and mark each clip for presentation.
          </p>
          <Link
            href={`/cases/${caseId}/timeline`}
            className="mt-5 inline-flex items-center gap-1 rounded bg-oxblood px-5 py-2 text-sm font-semibold text-parchment transition-colors hover:bg-oxblood-dark"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Return to the timeline
          </Link>
        </section>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-saddle">
              <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-[11px]">
                {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
              <span>{current?.time_label}</span>
              {current?.ordering === "uncertain" ? (
                <span className="rounded-full bg-secondary-fixed px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-on-secondary-fixed">
                  Order uncertain
                </span>
              ) : null}
              {current?.has_conflict ? (
                <span className="rounded-full bg-primary-fixed px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-on-primary-fixed">
                  Accounts differ
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => go(-1)}
                disabled={atStart}
                aria-label="Previous event"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-linen bg-surface-container-lowest text-espresso transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                disabled={atEnd}
                aria-label="Next event"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-linen bg-surface-container-lowest text-espresso transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
              </button>
            </div>
          </div>

          <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-linen/60">
            <div
              className="h-full rounded-full bg-oxblood transition-all"
              style={{ width: `${((index + 1) / total) * 100}%` }}
            />
          </div>

          {current ? (
            <section
              key={current.event.id}
              className="mt-6 grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12"
            >
              <article className="flex flex-col gap-6 lg:col-span-8">
                <div className="rounded-xl bg-surface-container-lowest p-7 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-saddle">
                    {current.time_label}
                  </p>
                  <h2 className="mt-2 font-serif text-3xl font-semibold leading-tight text-espresso">
                    {current.event.title}
                  </h2>
                  <p className="mt-3 text-base leading-7 text-on-surface-variant">
                    {current.event.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-saddle">
                    <span className="rounded bg-surface-container px-2 py-0.5">
                      {current.observations.length} attributed account
                      {current.observations.length === 1 ? "" : "s"}
                    </span>
                    {current.event.actors.length > 0 ? (
                      <span className="rounded bg-surface-container px-2 py-0.5">
                        Referenced: {current.event.actors.join(", ")}
                      </span>
                    ) : null}
                    {current.event.objects.length > 0 ? (
                      <span className="rounded bg-surface-container px-2 py-0.5">
                        Objects: {current.event.objects.join(", ")}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {current.observations.map((observation) => (
                    <article
                      key={observation.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-linen bg-surface-container-low p-5"
                    >
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-oxblood">
                          {observation.witness_display_name || observation.witness_identifier}
                          <span className="ml-2 font-mono font-normal text-saddle">
                            {observation.witness_identifier}
                          </span>
                        </p>
                        <blockquote className="mt-3 font-serif text-lg italic leading-7 text-espresso">
                          “{observation.excerpt}”
                        </blockquote>
                      </div>
                      <p className="text-[11px] text-saddle">
                        Described as {certaintyLabel(observation.certainty)} ·{" "}
                        {observation.source_type.replaceAll("_", " ")}
                      </p>
                    </article>
                  ))}
                </div>

                {current.media.length > 0 ? (
                  <div className="space-y-3">
                    {current.media.map((asset) => (
                      <div key={asset.id} className="overflow-hidden rounded-xl bg-espresso/95 shadow-lg">
                        <div className="flex items-center justify-between px-4 py-2 text-[11px] uppercase tracking-widest text-parchment/70">
                          <span>Illustrative visualisation</span>
                          <span className="font-mono">{asset.filename}</span>
                        </div>
                        {session ? (
                          <AuthenticatedVideo
                            contentUrl={asset.content_url}
                            token={session.token}
                          />
                        ) : null}
                        <p className="bg-espresso px-4 py-2 text-[11px] leading-5 text-parchment/70">
                          Generated from a witness account. Not a recording of the incident and not
                          a finding of fact.
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>

              <aside className="flex flex-col gap-4 lg:col-span-4">
                <div className="rounded-xl bg-surface-container-low p-5">
                  <h3 className="font-serif text-lg font-semibold text-espresso">
                    Reading this event
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-on-surface-variant">
                    Each card is one witness&apos;s account, kept separate. Agreement is shown as
                    corroboration, not as proof. Differences are not a finding that anyone is
                    wrong.
                  </p>
                </div>
                <div className="rounded-xl border border-linen p-5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-widest text-saddle">
                    Navigate
                  </h3>
                  <dl className="mt-3 space-y-2 text-xs text-on-surface-variant">
                    <div className="flex items-center justify-between gap-3">
                      <dt>Next / previous</dt>
                      <dd className="font-mono">← →</dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt>First / last</dt>
                      <dd className="font-mono">Home / End</dd>
                    </div>
                  </dl>
                </div>
                {timeline?.version ? (
                  <p className="text-[11px] leading-5 text-saddle">
                    Presentation is limited to approved timeline V{timeline.version.number} and
                    clips an operator has cleared for presentation.
                  </p>
                ) : null}
              </aside>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
