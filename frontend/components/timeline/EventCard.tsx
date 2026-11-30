import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import type { TimelineGroup } from "@/types/api";

function Mark({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-sm bg-ink/5 px-1.5 py-0.5 text-[10px] font-medium text-ink/70">
      {children}
    </span>
  );
}

export function EventCard({
  group,
  selected,
  onSelect,
}: {
  group: TimelineGroup;
  selected: boolean;
  onSelect: () => void;
}) {
  const conflict = group.has_conflict;
  const proposed = group.proposed;
  const uncertain = group.ordering === "uncertain";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group w-full rounded-md border border-l-[3px] px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        conflict
          ? "border-line border-l-accent bg-accent/10 hover:bg-accent/15"
          : proposed || uncertain
            ? "border-line border-l-tan bg-sunken hover:bg-hover"
            : "border-line border-l-muted bg-tan/25 hover:bg-tan/40",
        selected ? "ring-1 ring-accent" : "",
      )}
    >
      <span className="block font-mono text-[10px] font-medium text-muted">
        {group.time_label}
      </span>
      <span className="mt-0.5 block text-[13px] font-medium leading-5 text-ink">
        {group.event.title}
      </span>
      <span className="mt-1.5 flex flex-wrap items-center gap-1">
        {conflict ? <Mark>⚠ Accounts differ</Mark> : null}
        {proposed ? <Mark>Proposed</Mark> : null}
        {uncertain ? <Mark>Order uncertain</Mark> : null}
        {group.has_video ? <Mark>▶ Video</Mark> : null}
        {group.source_count > 0 ? <Mark>{group.source_count} sources</Mark> : null}
      </span>
    </button>
  );
}
