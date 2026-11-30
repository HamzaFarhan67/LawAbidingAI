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
  const columns = `160px repeat(${Math.max(lanes.length, 1)}, minmax(240px, 1fr))`;
  const established = groups.filter((group) => group.ordering === "established");
  const uncertain = groups.filter((group) => group.ordering === "uncertain");
  const ordered = [...established, ...uncertain];

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]" style={{ display: "grid", gridTemplateColumns: columns }}>
        <div className="border-b border-stone-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Described order
        </div>
        {lanes.map((lane) => (
          <div
            key={lane.witness_id}
            className="border-b border-l border-stone-200 px-3 py-2"
          >
            <p className="font-mono text-xs font-semibold text-slate-700">
              {lane.identifier}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {lane.display_name || "Unnamed witness"}
            </p>
          </div>
        ))}

        {ordered.map((group, index) => {
          const showBand =
            group.ordering === "uncertain" &&
            (index === 0 || ordered[index - 1].ordering !== "uncertain");
          return (
            <div key={group.event.id} className="contents">
              {showBand ? (
                <div
                  className="border-b border-stone-200 bg-stone-100 px-3 py-2 text-xs font-medium text-slate-600"
                  style={{ gridColumn: "1 / -1" }}
                >
                  Order not established — these events are not placed in a confirmed
                  sequence.
                </div>
              ) : null}
              <div className="border-b border-stone-200 px-3 py-3 text-xs leading-5 text-slate-600">
                <span className="block font-medium text-slate-700">{group.time_label}</span>
                <span className="mt-1 block text-[11px] text-slate-400">
                  {index + 1}
                </span>
              </div>
              {lanes.map((lane) => {
                const observations = observationsForLane(group, lane.witness_id);
                return (
                  <div
                    key={`${group.event.id}-${lane.witness_id}`}
                    className="border-b border-l border-stone-200 p-2"
                  >
                    {observations.length > 0 ? (
                      <EventCard
                        group={group}
                        selected={selectedEventId === group.event.id}
                        onSelect={() => onSelect(group)}
                      />
                    ) : (
                      <div className="rounded-md border border-dashed border-stone-200 px-3 py-4 text-center text-[11px] text-slate-400">
                        Not observed by this witness
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
