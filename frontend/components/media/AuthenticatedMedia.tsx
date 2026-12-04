"use client";

import { useEffect, useState } from "react";

import { Spinner } from "@/components/ui/primitives";
import { ApiError, fetchMediaBlob } from "@/lib/api";

export function AuthenticatedAudio({
  contentUrl,
  token,
  filename,
}: {
  contentUrl: string;
  token: string;
  filename: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchMediaBlob(contentUrl, token)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the audio.");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [contentUrl, token]);

  if (error) {
    return <p className="text-xs text-accent">{error}</p>;
  }
  if (!url) {
    return <Spinner label="Loading audio" />;
  }
  return (
    <div className="space-y-2">
      <audio controls preload="metadata" src={url} className="w-full">
        Your browser cannot play this recording.
      </audio>
      <p className="truncate text-xs text-muted">{filename}</p>
    </div>
  );
}

export function AuthenticatedVideo({
  contentUrl,
  token,
}: {
  contentUrl: string;
  token: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    async function load() {
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const blob = await fetchMediaBlob(contentUrl, token);
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
          setError(null);
          return;
        } catch (caught) {
          lastError = caught;
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 800));
          }
        }
      }
      if (!active) return;
      setError(
        lastError instanceof ApiError
          ? lastError.message
          : "Could not load the video. Check the backend and retry.",
      );
    }

    void load();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [contentUrl, token, reloadKey]);

  if (error) {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-tan bg-surface-container-low/50 px-6 text-center">
        <p className="text-sm text-accent">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setUrl(null);
            setReloadKey((value) => value + 1);
          }}
          className="rounded border border-oxblood/30 px-3 py-1.5 text-xs font-semibold text-oxblood transition-colors hover:bg-oxblood hover:text-parchment"
        >
          Retry video
        </button>
      </div>
    );
  }
  if (!url) {
    return <Spinner label="Loading video" />;
  }
  return (
    <video controls preload="metadata" src={url} className="w-full rounded-md bg-black">
      Your browser cannot play this video.
    </video>
  );
}

export function AuthenticatedImage({
  contentUrl,
  token,
  alt,
}: {
  contentUrl: string;
  token: string;
  alt: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchMediaBlob(contentUrl, token)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof ApiError ? caught.message : "Could not load the image.");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [contentUrl, token]);

  if (error) {
    return (
      <div className="grid h-24 place-items-center rounded border border-line bg-canvas px-2 text-center text-xs text-accent">
        {error}
      </div>
    );
  }
  if (!url) {
    return (
      <div className="grid h-24 place-items-center rounded border border-line bg-canvas">
        <Spinner label="Loading" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className="h-24 w-full rounded border border-line object-cover"
    />
  );
}
