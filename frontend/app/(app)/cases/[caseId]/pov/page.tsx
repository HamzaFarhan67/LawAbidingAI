"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { CaseSummary, Testimony } from "@/types/api";

export default function PovIndexPage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const router = useRouter();
  const { session } = useSession();
  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Testimony[]>(`/cases/${caseId}/testimonies`, { token: session.token }),
    ])
      .then(([loadedCase, testimonies]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        if (testimonies.length > 0) {
          router.replace(`/cases/${caseId}/testimonies/${testimonies[0].id}/video`);
          return;
        }
        setLoading(false);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the POV studio.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [caseId, router, session]);

  if (loading) {
    return <div className="mx-auto w-full max-w-7xl px-6 py-16 text-sm text-saddle">Loading POV studio…</div>;
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-16 text-center">
      {error ? (
        <div className="mb-4 rounded-lg border border-oxblood/30 bg-[#FBEDEA] px-4 py-3 text-sm text-oxblood">
          {error}
        </div>
      ) : null}
      <p className="font-serif text-3xl font-semibold text-espresso">No witness accounts yet</p>
      <p className="mx-auto mt-2 max-w-lg text-sm text-saddle">
        The POV studio builds from a witness testimony and its scene specification. Collect an
        account for {caseItem?.title ?? "this case"} first.
      </p>
      <Link
        href={`/cases/${caseId}/intake`}
        className="mt-5 inline-block rounded-lg bg-oxblood px-5 py-2.5 text-sm font-semibold text-parchment hover:bg-oxblood-dark"
      >
        Add testimony
      </Link>
    </div>
  );
}
