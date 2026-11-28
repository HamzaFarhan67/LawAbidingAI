"use client";

import { useRef, useState } from "react";

import { AuthenticatedImage } from "@/components/media/AuthenticatedMedia";
import { Badge, Button, Card, ErrorNote, Field, inputClass } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { humanize } from "@/lib/format";
import type { MediaAsset } from "@/types/api";

const ROLES = [
  "environment_reference",
  "evidence_reference",
  "context_reference",
] as const;

export function ReferenceImages({
  testimonyId,
  token,
  images,
  isOperator,
  onUploaded,
}: {
  testimonyId: string;
  token: string;
  images: MediaAsset[];
  isOperator: boolean;
  onUploaded: () => Promise<void>;
}) {
  const [role, setRole] = useState<(typeof ROLES)[number]>("environment_reference");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function upload() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("asset_type", "reference_image");
      form.append("usage_role", role);
      form.append("file", file);
      await apiFetch<MediaAsset>(`/testimonies/${testimonyId}/media`, {
        method: "POST",
        token,
        formData: form,
      });
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await onUploaded();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not upload the image.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Reference images
        </h2>
        <span className="text-xs text-slate-400">{images.length}</span>
      </div>

      {images.length === 0 ? (
        <p className="mt-2 text-xs leading-5 text-slate-500">
          No reference images. Reference material is optional; uploads are not treated as proof
          of the incident.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {images.map((asset) => (
            <li key={asset.id}>
              <AuthenticatedImage
                contentUrl={asset.content_url}
                token={token}
                alt={asset.filename}
              />
              <div className="mt-1 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] text-slate-400">{asset.filename}</span>
                <Badge tone="neutral">
                  {humanize(String(asset.asset_metadata.usage_role ?? "reference"))}
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}

      {isOperator ? (
        <div className="mt-4 space-y-3 border-t border-stone-200 pt-3">
          <Field label="Usage" htmlFor="image-role">
            <select
              id="image-role"
              className={inputClass}
              value={role}
              onChange={(event) => setRole(event.target.value as (typeof ROLES)[number])}
            >
              {ROLES.map((item) => (
                <option key={item} value={item}>
                  {humanize(item)}
                </option>
              ))}
            </select>
          </Field>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium hover:file:border-slate-400"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <div className="flex justify-end">
            <Button size="sm" disabled={busy || !file} onClick={() => void upload()}>
              {busy ? "Uploading…" : "Upload image"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
