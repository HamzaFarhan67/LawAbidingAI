import { AttributeList } from "@/components/testimony/AttributeList";
import { Badge, Card } from "@/components/ui/primitives";
import type { TestimonyAnalysis } from "@/types/api";

export function AnalysisPanel({ analysis }: { analysis: TestimonyAnalysis | null }) {
  if (!analysis) {
    return (
      <Card className="p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Analysis
        </h2>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          No analysis yet. Analyse the testimony to extract scene information.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Analysis
        </h2>
        <Badge tone={analysis.scene_ready ? "green" : "amber"}>
          {analysis.scene_ready ? "Scene ready" : "Scene detail missing"}
        </Badge>
      </div>

      {analysis.entities.length > 0 ? (
        <section className="mt-3">
          <h3 className="text-xs font-semibold text-slate-700">People, objects and place</h3>
          <ul className="mt-2 space-y-3">
            {analysis.entities.map((entity, index) => (
              <li key={`${entity.label.value}-${index}`}>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{entity.kind}</Badge>
                  <span className="text-xs text-slate-500">{entity.label.value}</span>
                </div>
                {entity.attributes.length > 0 ? (
                  <div className="mt-1.5">
                    <AttributeList attributes={entity.attributes} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-4">
        <h3 className="text-xs font-semibold text-slate-700">Actions</h3>
        <div className="mt-2">
          <AttributeList attributes={analysis.actions} empty="No actions extracted." />
        </div>
      </section>

      <section className="mt-4">
        <h3 className="text-xs font-semibold text-slate-700">Spatial relationships</h3>
        <div className="mt-2">
          <AttributeList
            attributes={analysis.spatial_relationships}
            empty="No spatial relationships extracted."
          />
        </div>
      </section>

      <section className="mt-4">
        <h3 className="text-xs font-semibold text-slate-700">Timing</h3>
        <div className="mt-2">
          <AttributeList
            attributes={analysis.temporal_references}
            empty="No timing information extracted."
          />
        </div>
      </section>

      <section className="mt-4">
        <h3 className="text-xs font-semibold text-slate-700">Uncertainties</h3>
        <div className="mt-2">
          <AttributeList
            attributes={analysis.uncertainties}
            empty="No uncertainties recorded."
          />
        </div>
      </section>

      {analysis.missing_information.length > 0 ? (
        <section className="mt-4">
          <h3 className="text-xs font-semibold text-slate-700">Missing scene information</h3>
          <ul className="mt-2 space-y-1.5">
            {analysis.missing_information.map((item) => (
              <li key={item.key} className="text-xs leading-5 text-slate-600">
                {item.description}
                {item.required_for_scene ? (
                  <span className="ml-1 text-amber-700">(needed for the scene)</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Card>
  );
}
