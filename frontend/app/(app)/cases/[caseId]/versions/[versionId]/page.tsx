"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Breadcrumb } from "@/components/approvals/Breadcrumb";
import { Badge, EmptyState, ErrorNote, Notice, Spinner } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { certaintyMeta, formatDateTime, humanize } from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  SnapshotConflict,
  SnapshotEvent,
  SnapshotInference,
  SnapshotObservation,
  TimelineSnapshot,
  VersionDetail,
} from "@/types/api";

interface SnapshotGroup {
  event: SnapshotEvent;
  observations: SnapshotObservation[];
  conflicts: SnapshotConflict[];
  inferences: SnapshotInference[];
  possibleMatch: boolean;
  added: boolean;
}

/** Group events for display only. Strong-match links merge; stored rows stay separate. */
function groupSnapshot(snapshot: TimelineSnapshot, addedEventIds: Set<string>): SnapshotGroup[] {
  const parent = new Map<string, string>(snapshot.events.map((event) => [event.id, event.id]));
  const find = (id: string): string => {
    let current = id;
    while (parent.get(current) !== current) {
      const next = parent.get(current);
      if (next === undefined) return current;
      current = next;
    }
    return current;
  };
  for (const link of snapshot.relationships) {
    if (
      link.match_class === "strong_match" &&
      parent.has(link.source_event_id) &&
      parent.has(link.target_event_id)
    ) {
      parent.set(find(link.source_event_id), find(link.target_event_id));
    }
  }

  const groups = new Map<string, SnapshotGroup>();
  for (const event of snapshot.events) {
    const root = find(event.id);
    const rootEvent = snapshot.events.find((item) => item.id === root) ?? event;
    const group = groups.get(root) ?? {
      event: rootEvent,
      observations: [],
      conflicts: [],
      inferences: [],
      possibleMatch: false,
      added: false,
    };
    if (addedEventIds.has(event.id)) group.added = true;
    groups.set(root, group);
  }
  for (const observation of snapshot.observations) {
    groups.get(find(observation.event_id))?.observations.push(observation);
  }
  for (const conflict of snapshot.conflicts) {
    const roots = new Set(conflict.related_event_ids.filter((id) => parent.has(id)).map(find));
    for (const root of roots) groups.get(root)?.conflicts.push(conflict);
  }
  for (const inference of snapshot.inferences) {
    const roots = new Set(inference.related_event_ids.filter((id) => parent.has(id)).map(find));
    for (const root of roots) groups.get(root)?.inferences.push(inference);
  }
  for (const link of snapshot.relationships) {
    if (link.relationship_type !== "possibly_same_event") continue;
    for (const id of [link.source_event_id, link.target_event_id]) {
      if (parent.has(id)) {
        const group = groups.get(find(id));
        if (group) group.possibleMatch = true;
      }
    }
  }

  // Snapshot events are already in chronological order; keep first appearance order.
  return [...groups.values()];
}

export default function VersionDetailPage() {
  const params = useParams<{ caseId: string; versionId: string }>();
  const { caseId, versionId } = params;
  const { session } = useSession();

  const [version, setVersion] = useState<VersionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    apiFetch<VersionDetail>(`/cases/${caseId}/timeline/versions/${versionId}`, {
      token: session.token,
    })
      .then((loaded) => {
        if (active) setVersion(loaded);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load this version.");
        }
      });
    return () => {
      active = false;
    };
  }, [caseId, versionId, session]);

  const groups = useMemo(() => {
    if (!version) return [];
    return groupSnapshot(version.snapshot, new Set(version.diff.added.events ?? []));
  }, [version]);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <ErrorNote>{error}</ErrorNote>
      </div>
    );
  }
  if (!version) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <Spinner label="Loading version" />
      </div>
    );
  }

  const label = `V${version.version_number}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <Breadcrumb
        caseId={caseId}
        trail={[{ label: "History", href: `/cases/${caseId}/versions` }, { label }]}
      />

      <div className="flex flex-col gap-2 border-b border-linen pb-6">
        <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
          Approved version · read only
        </p>
        <h1 className="font-serif text-4xl font-bold tracking-tight text-espresso">
          {version.snapshot.case.title} — {label}
        </h1>
        <p className="text-sm text-saddle">{version.change_summary}</p>
        <p className="text-xs text-saddle">
          Approved by {version.approved_by_name ?? "an operator"} ·{" "}
          {formatDateTime(version.approved_at)}
        </p>
      </div>

      <div className="mt-6">
        <Notice>
          This is a record of the approved timeline at {label}. It organises what witnesses
          described; it does not determine what happened.
          {version.diff.previous_version_number
            ? ` Items marked “Added in ${label}” were not in V${version.diff.previous_version_number}.`
            : ""}
        </Notice>
      </div>

      <section className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm md:grid-cols-4">
        {[
          ["Witnesses", version.snapshot.counts.witnesses],
          ["Events", version.snapshot.counts.events],
          ["Observations", version.snapshot.counts.observations],
          ["Accounts differ", version.snapshot.counts.conflicts],
        ].map(([name, value]) => (
          <div key={String(name)} className="flex flex-col gap-1">
            <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
              {String(value).padStart(2, "0")}
            </span>
            <span className="text-xs text-on-surface-variant">{name}</span>
          </div>
        ))}
      </section>

      <section className="mt-6 space-y-4" aria-label="Events in this version">
        {groups.length === 0 ? (
          <EmptyState title="No events in this version" description="This version holds no approved events." />
        ) : (
          groups.map((group) => (
            <article
              key={group.event.id}
              className="rounded-xl border border-linen bg-surface-container-lowest p-5 shadow-sm"
            >
              <p className="font-mono text-[10px] uppercase tracking-wide text-saddle/70">
                {group.event.time_label}
              </p>
              <h2 className="mt-1 font-serif text-lg font-semibold text-on-surface">
                {group.event.title}
              </h2>
              <div className="mt-2 flex flex-wrap gap-1">
                {group.added && version.diff.previous_version_number ? (
                  <Badge tone="amber">Added in {label}</Badge>
                ) : null}
                {group.inferences.some((item) => item.kind === "corroboration") ? (
                  <Badge tone="green">Corroborated</Badge>
                ) : null}
                {group.possibleMatch ? <Badge tone="blue">Possibly the same event</Badge> : null}
                {group.conflicts.length > 0 ? <Badge tone="red">Accounts differ</Badge> : null}
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {group.observations.map((observation) => (
                  <div key={observation.id} className="rounded-lg border border-linen p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-saddle">
                      {observation.witness_identifier}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-on-surface">{observation.description}</p>
                    <blockquote className="mt-2 border-l-2 border-linen pl-2 text-xs italic leading-5 text-saddle">
                      “{observation.excerpt}”
                    </blockquote>
                    <div className="mt-2">
                      <Badge tone={certaintyMeta(observation.certainty).tone}>
                        {certaintyMeta(observation.certainty).label}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>

              {group.conflicts.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {group.conflicts.map((conflict) => (
                    <p key={conflict.id} className="text-xs leading-5 text-oxblood">
                      {humanize(conflict.conflict_type)}: {conflict.description}
                    </p>
                  ))}
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>

      <div className="mt-8">
        <Link
          href={`/cases/${caseId}/versions`}
          className="text-sm font-semibold text-oxblood hover:underline"
        >
          ← All versions
        </Link>
      </div>
    </div>
  );
}
