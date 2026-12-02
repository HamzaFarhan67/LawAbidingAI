"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ApprovalSummary,
  UpdateStatusBadge,
} from "@/components/approvals/ApprovalSummary";
import { Breadcrumb } from "@/components/approvals/Breadcrumb";
import {
  Badge,
  Button,
  ErrorNote,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import {
  certaintyMeta,
  formatDateTime,
  humanize,
  sourceLabel,
} from "@/lib/format";
import { useSession } from "@/lib/session";
import type {
  ApprovalResponse,
  CaseSummary,
  RejectionResponse,
  UpdateDetail,
  UpdateObservation,
  VersionSummary,
} from "@/types/api";

interface ActionError {
  message: string;
  blockingIds: string[];
  needsCorrelation: boolean;
}

function describeError(caught: unknown): ActionError {
  if (!(caught instanceof ApiError)) {
    return {
      message:
        "The request did not complete. Check your connection and try again.",
      blockingIds: [],
      needsCorrelation: false,
    };
  }
  const blocking = caught.details.blocking_update_ids;
  const blockingIds = Array.isArray(blocking)
    ? blocking.filter((item): item is string => typeof item === "string")
    : [];
  switch (caught.code) {
    case "invalid_update_status":
      return {
        message:
          "This update has already been decided. Reload to see its current state.",
        blockingIds: [],
        needsCorrelation: false,
      };
    case "correlation_required":
      return {
        message:
          "Correlation has not run for this testimony's latest events. Run correlation, then return here.",
        blockingIds: [],
        needsCorrelation: true,
      };
    case "upstream_update_pending":
      return {
        message:
          "This update links to another witness's update that is still pending. Approve or reject that update first.",
        blockingIds,
        needsCorrelation: false,
      };
    default:
      return {
        message: caught.message,
        blockingIds: [],
        needsCorrelation: false,
      };
  }
}

function relationshipLabel(type: string, matchClass: string | null): string {
  if (matchClass === "strong_match") return "Describes the same event";
  if (type === "possibly_same_event") return "Possibly the same event";
  if (type === "conflicts_with") return "Accounts differ";
  return humanize(type);
}

export default function UpdateReviewPage() {
  const params = useParams<{ caseId: string; updateId: string }>();
  const { caseId, updateId } = params;
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [detail, setDetail] = useState<UpdateDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingApprove, setConfirmingApprove] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [approvedVersion, setApprovedVersion] = useState<VersionSummary | null>(
    null,
  );

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const loadedCase = await apiFetch<CaseSummary>(`/cases/${caseId}`, {
        token: session.token,
      });
      setCaseItem(loadedCase);
      if (loadedCase.role !== "operator") return;
      const loaded = await apiFetch<UpdateDetail>(`/updates/${updateId}`, {
        token: session.token,
      });
      setDetail(loaded);
    } catch (caught) {
      setLoadError(
        caught instanceof ApiError
          ? caught.message
          : "Could not load this update.",
      );
    }
  }, [caseId, updateId, session]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  const observationsByEvent = useMemo(() => {
    const map = new Map<string, UpdateObservation[]>();
    for (const observation of detail?.observations ?? []) {
      const list = map.get(observation.event_id) ?? [];
      list.push(observation);
      map.set(observation.event_id, list);
    }
    return map;
  }, [detail]);

  async function approve() {
    if (!session || !detail) return;
    setBusy(true);
    setActionError(null);
    try {
      const result = await apiFetch<ApprovalResponse>(
        `/updates/${detail.id}/approve`,
        {
          token: session.token,
          method: "POST",
        },
      );
      setApprovedVersion(result.version);
      setConfirmingApprove(false);
      await load();
    } catch (caught) {
      setActionError(describeError(caught));
      setConfirmingApprove(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function reject() {
    if (!session || !detail) return;
    if (!reason.trim()) {
      setActionError({
        message: "Enter a reason before rejecting.",
        blockingIds: [],
        needsCorrelation: false,
      });
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await apiFetch<RejectionResponse>(`/updates/${detail.id}/reject`, {
        token: session.token,
        method: "POST",
        body: { reason: reason.trim() },
      });
      setRejecting(false);
      setReason("");
      await load();
    } catch (caught) {
      setActionError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <ErrorNote>{loadError}</ErrorNote>
      </div>
    );
  }
  if (!caseItem) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <Spinner label="Loading update" />
      </div>
    );
  }
  if (caseItem.role !== "operator") {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <Breadcrumb caseId={caseId} trail={[{ label: "Review" }]} />
        <Notice>
          Review is limited to case operators. You can read the approved
          timeline and its version history.
        </Notice>
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 py-8">
        <Spinner label="Loading update" />
      </div>
    );
  }

  const pending = detail.status === "pending";
  const blocked =
    detail.requires_correlation || detail.blocking_update_ids.length > 0;
  const witnessLabel = detail.witness_identifier ?? "Witness";

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <Breadcrumb
        caseId={caseId}
        trail={[
          { label: "Review", href: `/cases/${caseId}/review` },
          { label: witnessLabel },
        ]}
      />

      <div className="flex flex-col gap-3 border-b border-linen pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-saddle">
            Proposed update · {witnessLabel}
          </p>
          <UpdateStatusBadge status={detail.status} />
        </div>
        <h1 className="font-serif text-4xl font-bold tracking-tight text-espresso">
          Review {witnessLabel}&apos;s contribution
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-saddle">
          {detail.summary}
        </p>
        <p className="text-xs text-saddle">
          Proposed {formatDateTime(detail.created_at)}
          {detail.created_by_name ? ` by ${detail.created_by_name}` : ""}
        </p>
      </div>

      <section className="mt-6" aria-label="Change summary">
        <ApprovalSummary counts={detail.counts} />
      </section>

      {approvedVersion ? (
        <div
          className="mt-6 rounded-xl border border-linen bg-surface-container-low p-5"
          role="status"
        >
          <p className="font-serif text-lg font-semibold text-on-surface">
            Approved as version V{approvedVersion.version_number}
          </p>
          <p className="mt-1 text-sm text-saddle">
            {approvedVersion.change_summary}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link
              href={`/cases/${caseId}/timeline`}
              className="rounded bg-oxblood px-4 py-2 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
            >
              Open timeline
            </Link>
            <Link
              href={`/cases/${caseId}/versions/${approvedVersion.id}`}
              className="rounded border border-linen px-4 py-2 text-sm font-semibold text-oxblood hover:bg-surface-container-lowest"
            >
              View version V{approvedVersion.version_number}
            </Link>
          </div>
        </div>
      ) : null}

      {!pending && !approvedVersion ? (
        <div className="mt-6">
          <Notice>
            {detail.status === "approved"
              ? "Approved"
              : humanize(detail.status)}
            {detail.reviewed_by_name ? ` by ${detail.reviewed_by_name}` : ""}
            {detail.reviewed_at
              ? ` on ${formatDateTime(detail.reviewed_at)}`
              : ""}
            .{detail.review_reason ? ` Reason: ${detail.review_reason}` : ""}
            {detail.version_id ? (
              <>
                {" "}
                <Link
                  href={`/cases/${caseId}/versions/${detail.version_id}`}
                  className="font-semibold text-oxblood hover:underline"
                >
                  View version V{detail.version_number}
                </Link>
              </>
            ) : null}
          </Notice>
        </div>
      ) : null}

      {pending && detail.requires_correlation ? (
        <div className="mt-6">
          <Notice>
            Correlation has not run for this testimony&apos;s latest events, so
            it cannot be approved yet.{" "}
            <Link
              href={`/cases/${caseId}/testimonies/${detail.originating_testimony_id}`}
              className="font-semibold text-oxblood hover:underline"
            >
              Open the testimony
            </Link>
          </Notice>
        </div>
      ) : null}

      {pending && detail.blocking_update_ids.length > 0 ? (
        <div className="mt-6">
          <Notice>
            This update links to another witness&apos;s update that is still
            pending. Approve or reject that update first:{" "}
            {detail.blocking_update_ids.map((id, index) => (
              <span key={id}>
                {index > 0 ? ", " : ""}
                <Link
                  href={`/cases/${caseId}/review/${id}`}
                  className="font-semibold text-oxblood hover:underline"
                >
                  update {id.slice(0, 8)}
                </Link>
              </span>
            ))}
          </Notice>
        </div>
      ) : null}

      {pending && detail.last_error ? (
        <div className="mt-6">
          <ErrorNote>{detail.last_error}</ErrorNote>
        </div>
      ) : null}

      {actionError ? (
        <div className="mt-6">
          <ErrorNote>
            {actionError.message}
            {actionError.blockingIds.map((id) => (
              <Link
                key={id}
                href={`/cases/${caseId}/review/${id}`}
                className="ml-2 font-semibold underline"
              >
                Open update {id.slice(0, 8)}
              </Link>
            ))}
            {actionError.needsCorrelation ? (
              <Link
                href={`/cases/${caseId}/testimonies/${detail.originating_testimony_id}`}
                className="ml-2 font-semibold underline"
              >
                Open the testimony
              </Link>
            ) : null}
          </ErrorNote>
        </div>
      ) : null}

      <details className="group mt-6 rounded-xl border border-linen bg-surface-container-lowest">
        <summary className="flex cursor-pointer items-center justify-between px-5 py-4 font-serif text-lg font-semibold text-on-surface">
          Review details
          <span className="material-symbols-outlined text-[20px] text-saddle transition-transform group-open:rotate-180">
            expand_more
          </span>
        </summary>
        <div className="space-y-8 border-t border-linen px-5 py-5">
          <DetailSection title="Events" count={detail.events.length}>
            {detail.events.map((event) => (
              <article
                key={event.id}
                className="rounded-lg border border-linen p-4"
              >
                <p className="font-mono text-[10px] uppercase tracking-wide text-saddle/70">
                  {event.time_label}
                </p>
                <p className="mt-1 text-sm font-semibold text-on-surface">
                  {event.title}
                </p>
                <p className="mt-1 text-sm leading-6 text-on-surface-variant">
                  {event.summary}
                </p>
                {(observationsByEvent.get(event.id) ?? []).map(
                  (observation) => (
                    <div key={observation.id} className="mt-3">
                      <blockquote className="border-l-2 border-linen pl-3 text-xs italic leading-5 text-saddle">
                        “{observation.excerpt}”
                      </blockquote>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <Badge tone="blue">
                          Witness account · {observation.witness_identifier}
                        </Badge>
                        <Badge tone={certaintyMeta(observation.certainty).tone}>
                          {certaintyMeta(observation.certainty).label}
                        </Badge>
                        <Badge tone="neutral">
                          {sourceLabel(observation.source_type)}
                        </Badge>
                      </div>
                    </div>
                  ),
                )}
              </article>
            ))}
          </DetailSection>

          <DetailSection
            title="Links to other accounts"
            count={detail.relationships.length}
          >
            {detail.relationships.map((link) => (
              <div
                key={link.id}
                className="rounded-lg border border-linen p-4 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={
                      link.relationship_type === "conflicts_with"
                        ? "red"
                        : "blue"
                    }
                  >
                    {relationshipLabel(
                      link.relationship_type,
                      link.match_class,
                    )}
                  </Badge>
                  {link.confidence === "inferred" ? (
                    <Badge tone="amber">AI inference — review</Badge>
                  ) : null}
                </div>
                <p className="mt-2 text-on-surface">
                  {link.source_event_title ?? "Event"}{" "}
                  <span className="text-saddle">→</span>{" "}
                  {link.target_event_title ?? "Event"}
                </p>
                {link.explanation ? (
                  <p className="mt-1 text-xs leading-5 text-saddle">
                    {link.explanation}
                  </p>
                ) : null}
              </div>
            ))}
          </DetailSection>

          <DetailSection
            title="Accounts differ"
            count={detail.conflicts.length}
          >
            {detail.conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-lg border border-oxblood/30 p-4 text-sm"
              >
                <div className="flex items-center gap-2">
                  <Badge tone="red">Accounts differ</Badge>
                  <span className="text-xs text-saddle">
                    {humanize(conflict.conflict_type)}
                  </span>
                </div>
                <p className="mt-2 text-on-surface">{conflict.description}</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {conflict.excerpts.map((excerpt, index) => (
                    <blockquote
                      key={`${conflict.id}-${index}`}
                      className="border-l-2 border-linen pl-3 text-xs italic leading-5 text-saddle"
                    >
                      <span className="not-italic font-semibold text-espresso">
                        {excerpt.witness_identifier ?? "Witness"}:
                      </span>{" "}
                      “{excerpt.excerpt ?? ""}”
                    </blockquote>
                  ))}
                </div>
              </div>
            ))}
          </DetailSection>

          <DetailSection
            title="Classifications"
            count={detail.inferences.length}
          >
            {detail.inferences.map((inference) => (
              <div
                key={inference.id}
                className="rounded-lg border border-linen p-4 text-sm"
              >
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      inference.kind === "corroboration" ? "green" : "amber"
                    }
                  >
                    {inference.kind === "corroboration"
                      ? "Corroborated"
                      : "AI inference — review"}
                  </Badge>
                </div>
                <p className="mt-2 text-on-surface">{inference.description}</p>
              </div>
            ))}
          </DetailSection>

          <DetailSection
            title="Videos and source files"
            count={detail.media.length}
          >
            {detail.media.map((asset) => (
              <div
                key={asset.id}
                className="flex items-center gap-2 text-sm text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px] text-saddle">
                  {asset.asset_type === "generated_video"
                    ? "movie"
                    : asset.asset_type === "audio"
                      ? "graphic_eq"
                      : "image"}
                </span>
                {asset.filename}
                {asset.asset_type === "generated_video" ? (
                  <span className="text-xs text-saddle">
                    · Illustrative visualisation
                  </span>
                ) : null}
              </div>
            ))}
          </DetailSection>
        </div>
      </details>

      {pending ? (
        <section
          className="mt-6 rounded-xl border border-linen bg-surface-container-low p-5"
          aria-label="Decision"
        >
          {rejecting ? (
            <div className="space-y-3">
              <Field
                label="Reason for rejection"
                htmlFor="reject-reason"
                hint="Required. Stored with the update and in the audit log."
              >
                <textarea
                  id="reject-reason"
                  className={`${inputClass} min-h-[96px]`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={2000}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  onClick={() => void reject()}
                  disabled={busy || !reason.trim()}
                >
                  {busy ? "Rejecting…" : "Confirm rejection"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setRejecting(false)}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : confirmingApprove ? (
            <div className="space-y-3">
              <p className="text-sm text-on-surface">
                Approving adds this material to the approved timeline and
                records a new version. Approved versions cannot be edited.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void approve()} disabled={busy}>
                  {busy ? "Approving…" : "Confirm approval"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setConfirmingApprove(false)}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={() => {
                  setActionError(null);
                  setConfirmingApprove(true);
                }}
                disabled={busy || blocked}
              >
                Approve update
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setActionError(null);
                  setRejecting(true);
                }}
                disabled={busy}
              >
                Reject update
              </Button>
              {blocked ? (
                <span className="text-xs text-saddle">
                  Resolve the notice above to approve.
                </span>
              ) : null}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

function DetailSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-saddle">
        {title} ({count})
      </h3>
      <div className="mt-3 space-y-3">
        {count === 0 ? (
          <p className="text-xs text-saddle">None in this update.</p>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
