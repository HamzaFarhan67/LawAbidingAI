import { EventCard } from "@/components/timeline/EventCard";
import type { TimelineGroup, TimelineLane, TimelineObservation } from "@/types/api";

function observationsForLane(
  group: TimelineGroup,
  witnessId: string,
): TimelineObservation[] {
  return group.observations.filter((item) => item.witness_id === witnessId);
}

export function TimelineGrid({
  lanes,
  groups,
  selectedEventId,
  onSelect,
}: {
  lanes: TimelineLane[];
  groups: TimelineGroup[];
  selectedEventId: string | null;
  onSelect: (group: TimelineGroup) => void;
}) {
  const established = groups.filter((group) => group.ordering === "established");
  const uncertain = groups.filter((group) => group.ordering === "uncertain");
  const ordered = [...established, ...uncertain];
  const columns = `180px repeat(${Math.max(ordered.length, 1)}, minmax(190px, 1fr))`;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]" style={{ display: "grid", gridTemplateColumns: columns }}>
        <div className="sticky left-0 z-10 border-b border-line bg-sunken px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          Witness / source
        </div>
        {ordered.map((group) => (
          <div
            key={`head-${group.event.id}`}
            className="border-b border-l border-line px-3 py-2.5"
          >
            <p className="font-mono text-[11px] font-medium text-muted">{group.time_label}</p>
            {group.ordering === "uncertain" ? (
              <p className="mt-0.5 text-[10px] text-accent">Order uncertain</p>
            ) : null}
          </div>
        ))}

        {lanes.map((lane, laneIndex) => (
          <div key={lane.witness_id} className="contents">
            <div
              className={`sticky left-0 z-10 flex items-center gap-2 bg-surface px-4 py-3 ${
                laneIndex < lanes.length - 1 ? "border-b border-line" : ""
              }`}
            >
              <span className="h-7 w-1 rounded-full bg-muted" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-ink">{lane.identifier}</p>
                <p className="truncate text-[11px] text-muted">
                  {lane.display_name || "Unnamed witness"}
                </p>
              </div>
            </div>
            {ordered.map((group, groupIndex) => {
              const observations = observationsForLane(group, lane.witness_id);
              return (
                <div
                  key={`${group.event.id}-${lane.witness_id}`}
                  className={`border-l border-line px-2 py-2 ${
                    laneIndex < lanes.length - 1 ? "border-b" : ""
                  } ${groupIndex < ordered.length - 1 ? "border-r border-r-line/60" : ""}`}
                >
                  {observations.length > 0 ? (
                    <EventCard
                      group={group}
                      selected={selectedEventId === group.event.id}
                      onSelect={() => onSelect(group)}
                    />
                  ) : (
                    <div className="flex h-full min-h-12 items-center justify-center rounded-md border border-dashed border-line px-2 text-center text-[10px] text-muted/60">
                      Not observed
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
