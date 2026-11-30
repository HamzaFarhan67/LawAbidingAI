"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { EventDetailPanel } from "@/components/timeline/EventDetailPanel";
import { TimelineGrid } from "@/components/timeline/TimelineGrid";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { CaseSummary, TimelineGroup, TimelineResponse, Witness } from "@/types/api";

type View = "combined" | "witness";

export default function TimelinePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [view, setView] = useState<View>("combined");
  const [witnessId, setWitnessId] = useState("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isOperator = caseItem?.role === "operator";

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
        const search = new URLSearchParams(window.location.search);
        if (search.get("view") === "witness") setView("witness");
        const requested = search.get("witness");
        const initial =
          loadedWitnesses.find((item) => item.id === requested)?.id ??
          loadedWitnesses[0]?.id ??
          "";
        setWitnessId(initial);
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
    const query = new URLSearchParams({
      view,
      include_proposed: isOperator ? "true" : "false",
    });
    if (view === "witness" && witnessId) query.set("witness_ids", witnessId);
    const loaded = await apiFetch<TimelineResponse>(
      `/cases/${caseId}/timeline?${query.toString()}`,
      { token: session.token },
    );
    setTimeline(loaded);
  }, [caseId, session, caseItem, view, witnessId, isOperator]);

  useEffect(() => {
    if (!session || !caseItem) return;
    let active = true;
    Promise.resolve()
      .then(loadTimeline)
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError ? caught.message : "Could not load the timeline.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadTimeline, session, caseItem]);

  const selectedGroup: TimelineGroup | null =
    timeline?.groups.find((group) => group.event.id === selectedEventId) ?? null;

  function chooseView(next: View) {
    setView(next);
    setSelectedEventId(null);
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading timeline" />
      </div>
    );
  }

  if (!caseItem) {
    return <ErrorNote>{error ?? "Case not found."}</ErrorNote>;
  }

  const groups = timeline?.groups ?? [];

  return (
    <div className="space-y-5">
      <div>
        <Link
          href={`/cases/${caseId}`}
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← {caseItem.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Case timeline
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              Events in the order each witness described them. Accounts are not merged or
              ranked, and no clock time is invented.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {timeline?.version ? (
              <Badge tone="green">Version {timeline.version.number}</Badge>
            ) : null}
            {timeline?.proposed ? <Badge tone="amber">Proposed preview</Badge> : null}
            <Badge tone="blue">{groups.length} events</Badge>
          </div>
        </div>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {timeline?.proposed ? (
        <Notice>
          These events are proposed and awaiting operator approval. They are not part of an
          approved timeline yet.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="inline-flex rounded-md border border-stone-300 bg-white p-0.5">
          <Button
            variant={view === "combined" ? "primary" : "ghost"}
            size="sm"
            onClick={() => chooseView("combined")}
          >
            Combined
          </Button>
          <Button
            variant={view === "witness" ? "primary" : "ghost"}
            size="sm"
            onClick={() => chooseView("witness")}
          >
            Individual witness
          </Button>
          <Button variant="ghost" size="sm" disabled title="Available in Phase 5">
            Compare
          </Button>
        </div>

        {view === "witness" && witnesses.length > 0 ? (
          <div className="flex items-center gap-2">
            <label htmlFor="timeline-witness" className="text-xs text-slate-500">
              Witness
            </label>
            <select
              id="timeline-witness"
              className={`${inputClass} w-48`}
              value={witnessId}
              onChange={(event) => {
                setWitnessId(event.target.value);
                setSelectedEventId(null);
              }}
            >
              {witnesses.map((witness) => (
                <option key={witness.id} value={witness.id}>
                  {witness.identifier}
                  {witness.display_name ? ` — ${witness.display_name}` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {groups.length === 0 ? (
        isOperator ? (
          <EmptyState
            title="No timeline events yet"
            description="Open a testimony, extract its events, then return here. Proposed events are visible to operators before approval."
            action={
              <Link
                href={`/cases/${caseId}`}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Open the case
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="No approved timeline yet"
            description="Proposed events are waiting for operator review. Approved events will appear here once a timeline update is approved."
          />
        )
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="overflow-hidden">
            <TimelineGrid
              lanes={timeline?.lanes ?? []}
              groups={groups}
              selectedEventId={selectedEventId}
              onSelect={(group) => setSelectedEventId(group.event.id)}
            />
          </Card>
          {selectedGroup ? (
            <EventDetailPanel
              caseId={caseId}
              group={selectedGroup}
              token={session?.token ?? ""}
              onClose={() => setSelectedEventId(null)}
            />
          ) : (
            <Card className="p-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Event details
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Select an event card to read each witness description, source excerpt and
                linked material.
              </p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
