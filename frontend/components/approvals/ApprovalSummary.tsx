import { Badge } from "@/components/ui/primitives";
import { updateStatusMeta } from "@/lib/format";
import type { UpdateCounts } from "@/types/api";

export function UpdateStatusBadge({ status }: { status: string }) {
  const meta = updateStatusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** One-line description built only from counts. Neutral wording, no conclusions. */
export function countsLine(counts: UpdateCounts): string {
  const parts = [
    `${counts.new_events} new event${counts.new_events === 1 ? "" : "s"}`,
    `${counts.observations_attached} observation${counts.observations_attached === 1 ? "" : "s"} attached`,
    `${counts.possible_matches} possible match${counts.possible_matches === 1 ? "" : "es"}`,
    `${counts.conflicts} conflict${counts.conflicts === 1 ? "" : "s"}`,
    `${counts.corroborated} corroborated`,
  ];
  if (counts.videos > 0) parts.push(`${counts.videos} video${counts.videos === 1 ? "" : "s"}`);
  if (counts.media > 0) parts.push(`${counts.media} source file${counts.media === 1 ? "" : "s"}`);
  return parts.join(" · ");
}

const ITEMS: Array<{ key: keyof UpdateCounts; label: string; tone?: "conflict" }> = [
  { key: "new_events", label: "New events" },
  { key: "observations_attached", label: "Observations attached" },
  { key: "possible_matches", label: "Possible matches" },
  { key: "conflicts", label: "Accounts differ", tone: "conflict" },
  { key: "corroborated", label: "Corroborated events" },
];

export function ApprovalSummary({ counts }: { counts: UpdateCounts }) {
  return (
    <div className="grid grid-cols-2 gap-4 rounded-xl bg-surface-container-lowest p-6 shadow-sm md:grid-cols-3 lg:grid-cols-6">
      {ITEMS.map((item) => (
        <div key={item.key} className="flex flex-col gap-1">
          <span
            className={`font-serif text-[32px] font-semibold leading-[40px] ${
              item.tone === "conflict" && counts[item.key] > 0
                ? "text-primary-container"
                : "text-on-surface"
            }`}
          >
            {String(counts[item.key]).padStart(2, "0")}
          </span>
          <span className="text-xs text-on-surface-variant">{item.label}</span>
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <span className="font-serif text-[32px] font-semibold leading-[40px] text-on-surface">
          {String(counts.videos + counts.media).padStart(2, "0")}
        </span>
        <span className="text-xs text-on-surface-variant">
          Videos and source files ({counts.videos} video{counts.videos === 1 ? "" : "s"})
        </span>
      </div>
    </div>
  );
}
