"use client";

import Link from "next/link";

import {
  AuthenticatedAudio,
  AuthenticatedImage,
  AuthenticatedVideo,
} from "@/components/media/AuthenticatedMedia";
import { Badge, Button, Card, Notice } from "@/components/ui/primitives";
import { certaintyMeta, sourceLabel } from "@/lib/format";
import type { TimelineGroup } from "@/types/api";

export function EventDetailPanel({
  caseId,
  group,
  token,
  onClose,
}: {
  caseId: string;
  group: TimelineGroup | null;
  token: string;
  onClose: () => void;
}) {
  if (!group) return null;

  const images = group.media.filter((item) => item.asset_type === "reference_image");
  const videos = group.media.filter((item) => item.asset_type === "generated_video");
  const audio = group.media.filter((item) => item.asset_type === "audio");
  const testimonyId = group.observations[0]?.testimony_id;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
            {group.time_label}
          </p>
          <h2 className="mt-1 text-base font-semibold leading-6 text-slate-950">
            {group.event.title}
          </h2>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close details">
          Close
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        <Badge tone={group.event.approval_status === "approved" ? "green" : "amber"}>
          {group.event.approval_status === "approved" ? "Approved" : "Proposed"}
        </Badge>
        {group.has_conflict ? <Badge tone="red">Accounts differ</Badge> : null}
        {group.ordering === "uncertain" ? (
          <Badge tone="amber">Order uncertain</Badge>
        ) : null}
        {group.has_video ? <Badge tone="blue">Video available</Badge> : null}
      </div>

      {group.proposed ? (
        <div className="mt-3">
          <Notice>
            Proposed timeline material. It is visible to operators for review and is not part
            of an approved timeline.
          </Notice>
        </div>
      ) : null}

      <p className="mt-3 text-sm leading-6 text-slate-700">{group.event.summary}</p>

      <section className="mt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Witness descriptions
        </h3>
        <div className="mt-2 space-y-2">
          {group.observations.map((observation) => {
            const certainty = certaintyMeta(observation.certainty);
            return (
              <article
                key={observation.id}
                className="rounded-md border border-stone-200 px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{observation.witness_identifier}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {observation.witness_display_name || "Witness account"}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Badge tone={certainty.tone}>{certainty.label}</Badge>
                    <Badge tone="neutral">{sourceLabel(observation.source_type)}</Badge>
                  </div>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-800">
                  {observation.description}
                </p>
                <blockquote className="mt-1.5 border-l-2 border-stone-200 pl-2 text-xs italic leading-5 text-slate-500">
                  “{observation.excerpt}”
                </blockquote>
              </article>
            );
          })}
        </div>
      </section>

      {group.conflicts.length > 0 ? (
        <section className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Conflicts
          </h3>
          <ul className="mt-2 space-y-2">
            {group.conflicts.map((conflict) => (
              <li
                key={conflict.id}
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2"
              >
                <p className="text-xs font-medium text-red-900">Accounts differ</p>
                <p className="mt-1 text-xs leading-5 text-red-800">
                  {conflict.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {group.relationships.length > 0 ? (
        <section className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Related events
          </h3>
          <ul className="mt-2 space-y-1.5">
            {group.relationships.map((relationship) => (
              <li key={relationship.id} className="text-xs leading-5 text-slate-600">
                <span className="font-medium text-slate-800">
                  {relationship.relationship_type.replaceAll("_", " ")}
                </span>
                {relationship.explanation ? ` — ${relationship.explanation}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Sources
        </h3>
        {group.media.length === 0 ? (
          <p className="mt-2 text-xs leading-5 text-slate-500">
            The transcript excerpt above is the source for this event.
          </p>
        ) : (
          <div className="mt-2 space-y-3">
            {videos.map((item) => (
              <div key={item.id}>
                {token ? (
                  <AuthenticatedVideo contentUrl={item.content_url} token={token} />
                ) : null}
                <p className="mt-1 text-[11px] text-slate-400">
                  Illustrative visualisation · {item.filename}
                </p>
              </div>
            ))}
            {images.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {images.map((item) => (
                  <div key={item.id}>
                    {token ? (
                      <AuthenticatedImage
                        contentUrl={item.content_url}
                        token={token}
                        alt={item.filename}
                      />
                    ) : null}
                    <p className="mt-1 truncate text-[11px] text-slate-400">
                      {item.filename}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            {audio.map((item) => (
              <div key={item.id}>
                {token ? (
                  <AuthenticatedAudio
                    contentUrl={item.content_url}
                    token={token}
                    filename={item.filename}
                  />
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {testimonyId ? (
        <Link
          href={`/cases/${caseId}/testimonies/${testimonyId}`}
          className="mt-4 inline-block text-xs font-medium text-slate-700 underline underline-offset-2"
        >
          Open testimony for transcript, clarifications and full sources
        </Link>
      ) : null}
    </Card>
  );
}
