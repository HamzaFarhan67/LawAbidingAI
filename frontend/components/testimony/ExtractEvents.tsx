"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Badge, Button, Card, ErrorNote, Spinner } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import type { EventSummary, ProcessingJob } from "@/types/api";

export function ExtractEvents({
  caseId,
  testimonyId,
  witnessId,
  token,
  isOperator,
  disabled = false,
}: {
  caseId: string;
  testimonyId: string;
  witnessId: string;
  token: string;
  isOperator: boolean;
  disabled?: boolean;
}) {
  const [eventList, setEventList] = useState<EventSummary[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [correlating, setCorrelating] = useState(false);
  const [correlationNote, setCorrelationNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadEvents = useCallback(async () => {
    const loaded = await apiFetch<EventSummary[]>(
      `/testimonies/${testimonyId}/events`,
      { token },
    );
    if (mounted.current) setEventList(loaded);
    return loaded;
  }, [testimonyId, token]);

  useEffect(() => {
    if (!token) return;
    loadEvents().catch(() => undefined);
  }, [loadEvents, token]);

  async function extract() {
    if (disabled) return;
    setBusy(true);
    setError(null);
    setTimedOut(false);
    try {
      await apiFetch<ProcessingJob>(`/testimonies/${testimonyId}/extract-events`, {
        method: "POST",
        token,
      });
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const loaded = await loadEvents();
        if (loaded.length > 0) return;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (mounted.current) setTimedOut(true);
    } catch (caught) {
      if (mounted.current) {
        setError(
          caught instanceof ApiError ? caught.message : "Could not extract timeline events.",
        );
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function correlate() {
    if (disabled || count === 0) return;
    setCorrelating(true);
    setError(null);
    setCorrelationNote(null);
    try {
      await apiFetch<ProcessingJob>(`/testimonies/${testimonyId}/correlate`, {
        method: "POST",
        token,
      });
      if (mounted.current) {
        setCorrelationNote(
          "Correlation queued. Open the timeline to review proposed links and conflicts.",
        );
      }
    } catch (caught) {
      if (mounted.current) {
        setError(
          caught instanceof ApiError ? caught.message : "Could not start correlation.",
        );
      }
    } finally {
      if (mounted.current) setCorrelating(false);
    }
  }

  if (!isOperator) return null;

  const count = eventList?.length ?? 0;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Timeline events
        </h2>
        {count > 0 ? <Badge tone="blue">{count} extracted</Badge> : null}
      </div>
      <p className="mt-2 text-xs leading-5 text-muted">
        Extract discrete events in the order this witness described them. Proposed events are
        visible to operators on the timeline and are not approved timeline material.
      </p>

      {eventList === null && busy ? (
        <div className="mt-3">
          <Spinner label="Loading events" />
        </div>
      ) : null}

      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      {timedOut ? (
        <p className="mt-3 text-xs leading-5 text-accent">
          Extraction is still running. Open the timeline to check for new events.
        </p>
      ) : null}
      {correlationNote ? (
        <p className="mt-3 text-xs leading-5 text-tertiary">{correlationNote}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={count > 0 ? "secondary" : "primary"}
          disabled={busy || disabled}
          onClick={() => void extract()}
        >
          {busy ? "Extracting…" : count > 0 ? "Re-extract events" : "Extract events"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={correlating || disabled || count === 0}
          onClick={() => void correlate()}
        >
          {correlating ? "Starting…" : "Correlate events"}
        </Button>
        <Link
          href={`/cases/${caseId}/timeline?view=witness&witness=${witnessId}`}
          className="inline-flex items-center rounded-md border border-tan bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-tan hover:bg-canvas"
        >
          Open timeline
        </Link>
        <Link
          href={`/cases/${caseId}/comparison`}
          className="inline-flex items-center rounded-md border border-tan bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-tan hover:bg-canvas"
        >
          Compare witnesses
        </Link>
      </div>
      {disabled ? (
        <p className="mt-2 text-xs leading-5 text-muted">
          Build the scene specification before extracting timeline events.
        </p>
      ) : null}
    </Card>
  );
}
