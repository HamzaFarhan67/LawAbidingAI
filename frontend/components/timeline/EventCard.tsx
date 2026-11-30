import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import type { TimelineGroup } from "@/types/api";

export function EventCard({
  group,
  selected,
  onSelect,
}: {
  group: TimelineGroup;
  selected: boolean;
  onSelect: () => void;
}) {
  const badges: { tone: "amber" | "red" | "blue" | "neutral"; label: string }[] = [];
  if (group.proposed) badges.push({ tone: "amber", label: "Proposed" });
  if (group.has_conflict) badges.push({ tone: "red", label: "Accounts differ" });
  if (group.ordering === "uncertain") {
    badges.push({ tone: "amber", label: "Order uncertain" });
  }
  if (group.has_video) badges.push({ tone: "blue", label: "Video" });
  if (group.source_count > 0) {
    badges.push({ tone: "neutral", label: `${group.source_count} sources` });
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full rounded-md border bg-white p-3 text-left transition-colors hover:border-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900",
        selected ? "border-slate-900 ring-1 ring-slate-900" : "border-stone-200",
      )}
    >
      <span className="block text-[11px] font-medium text-slate-500">
        {group.time_label}
      </span>
      <span className="mt-1 block text-sm font-medium leading-5 text-slate-900">
        {group.event.title}
      </span>
      <span className="mt-2 flex flex-wrap gap-1">
        {badges.slice(0, 3).map((badge) => (
          <Badge key={badge.label} tone={badge.tone}>
            {badge.label}
          </Badge>
        ))}
      </span>
    </button>
  );
}
