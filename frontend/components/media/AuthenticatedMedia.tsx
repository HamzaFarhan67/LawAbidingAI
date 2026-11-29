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
    return <p className="text-xs text-red-700">{error}</p>;
  }
  if (!url) {
    return <Spinner label="Loading audio" />;
  }
  return (
    <div className="space-y-2">
      <audio controls preload="metadata" src={url} className="w-full">
        Your browser cannot play this recording.
      </audio>
      <p className="truncate text-xs text-slate-500">{filename}</p>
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
        setError(caught instanceof ApiError ? caught.message : "Could not load the video.");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [contentUrl, token]);

  if (error) {
    return <p className="text-xs text-red-700">{error}</p>;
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
      <div className="grid h-24 place-items-center rounded border border-stone-200 bg-stone-50 px-2 text-center text-xs text-red-700">
        {error}
      </div>
    );
  }
  if (!url) {
    return (
      <div className="grid h-24 place-items-center rounded border border-stone-200 bg-stone-50">
        <Spinner label="Loading" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className="h-24 w-full rounded border border-stone-200 object-cover"
    />
  );
}
