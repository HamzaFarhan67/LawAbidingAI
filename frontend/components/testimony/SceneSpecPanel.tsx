"use client";

import { useState } from "react";

import { AttributeList } from "@/components/testimony/AttributeList";
import { Badge, Button, Card, ErrorNote } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { SceneSpecificationRecord } from "@/types/api";

export function SceneSpecPanel({
  testimonyId,
  token,
  isOperator,
  scene,
  versions,
  clarificationPending,
  onChanged,
}: {
  testimonyId: string;
  token: string;
  isOperator: boolean;
  scene: SceneSpecificationRecord | null;
  versions: SceneSpecificationRecord[];
  clarificationPending: boolean;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function build() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch<SceneSpecificationRecord>(
        `/testimonies/${testimonyId}/scene-specifications`,
        { method: "POST", token },
      );
      await onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not build the scene.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Scene specification
          </h2>
          {scene ? <Badge tone="blue">v{scene.version}</Badge> : null}
        </div>
        {isOperator ? (
          <Button
            size="sm"
            variant={scene ? "secondary" : "primary"}
            disabled={busy || clarificationPending}
            onClick={() => void build()}
          >
            {busy ? "Building…" : scene ? "Rebuild" : "Build scene"}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {!scene ? (
        <p className="mt-2 text-xs leading-5 text-slate-500">
          {clarificationPending
            ? "Answer the clarification question before building the scene specification."
            : "No scene specification built yet."}
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {scene.specification.title}
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              {scene.specification.summary}
            </p>
          </div>

          <section>
            <h3 className="text-xs font-semibold text-slate-700">Setting</h3>
            <div className="mt-2">
              <AttributeList attributes={[scene.specification.setting]} />
            </div>
          </section>

          {scene.specification.entities.length > 0 ? (
            <section>
              <h3 className="text-xs font-semibold text-slate-700">Entities</h3>
              <ul className="mt-2 space-y-3">
                {scene.specification.entities.map((entity, index) => (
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

          <section>
            <h3 className="text-xs font-semibold text-slate-700">Actions</h3>
            <div className="mt-2">
              <AttributeList attributes={scene.specification.actions} />
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-slate-700">Sequence and timing</h3>
            <div className="mt-2">
              <AttributeList attributes={scene.specification.temporal} />
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-slate-700">Spatial</h3>
            <div className="mt-2">
              <AttributeList attributes={scene.specification.spatial} />
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-slate-700">Uncertainties</h3>
            <div className="mt-2">
              <AttributeList attributes={scene.specification.uncertainties} />
            </div>
          </section>

          {scene.specification.clarifications.length > 0 ? (
            <section>
              <h3 className="text-xs font-semibold text-slate-700">
                From clarification answers
              </h3>
              <div className="mt-2">
                <AttributeList attributes={scene.specification.clarifications} />
              </div>
            </section>
          ) : null}

          {scene.specification.notes.length > 0 ? (
            <ul className="space-y-1 text-[11px] leading-5 text-slate-400">
              {scene.specification.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}

          <p className="text-[11px] leading-5 text-slate-400">
            Built {formatDateTime(scene.created_at)} · {scene.source_references.length} source
            reference(s). Illustrative only.
          </p>

          {versions.length > 1 ? (
            <details>
              <summary className="cursor-pointer text-xs font-medium text-slate-600">
                Version history ({versions.length})
              </summary>
              <ol className="mt-2 space-y-1.5">
                {versions.map((version) => (
                  <li
                    key={version.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-stone-200 px-3 py-2"
                  >
                    <span className="font-mono text-xs text-slate-500">
                      v{version.version}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(version.created_at)}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
        </div>
      )}
    </Card>
  );
}
