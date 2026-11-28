import { Badge } from "@/components/ui/primitives";
import { certaintyMeta, sourceLabel } from "@/lib/format";
import type { SceneAttribute } from "@/types/api";

export function AttributeList({
  attributes,
  empty,
}: {
  attributes: SceneAttribute[];
  empty?: string;
}) {
  if (attributes.length === 0) {
    return empty ? <p className="text-xs leading-5 text-slate-500">{empty}</p> : null;
  }
  return (
    <ul className="space-y-2">
      {attributes.map((attribute, index) => {
        const certainty = certaintyMeta(attribute.certainty);
        return (
          <li
            key={`${attribute.value}-${index}`}
            className="rounded-md border border-stone-200 px-3 py-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 flex-1 text-sm leading-6 text-slate-800">
                {attribute.value}
              </p>
              <div className="flex shrink-0 flex-wrap gap-1">
                <Badge tone={certainty.tone}>{certainty.label}</Badge>
                <Badge tone="neutral">{sourceLabel(attribute.source_type)}</Badge>
              </div>
            </div>
            {attribute.excerpt ? (
              <p className="mt-1.5 border-l-2 border-stone-200 pl-2 text-xs italic leading-5 text-slate-500">
                “{attribute.excerpt}”
              </p>
            ) : null}
            {attribute.explanation ? (
              <p className="mt-1 text-xs leading-5 text-amber-800">
                {attribute.explanation}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
