"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { CaseSummary, MediaAsset, Testimony, Witness } from "@/types/api";

const SAMPLE_TRANSCRIPTS: Record<string, string> = {
  W001:
    "I was standing outside the shop when a dark car pulled up near the entrance. A man got out and started arguing with another man who was already there. After a while the first man hit him, then ran off towards the north end of the street.",
  W002:
    "I was across the road from the shop. A car arrived and two men were shouting at each other. I saw one of them push the other, and then the man in the dark jacket walked away east. I did not see the car leave.",
};

export default function IntakePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const router = useRouter();
  const { session } = useSession();

  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [witnessId, setWitnessId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Testimony | null>(null);

  const isOperator = caseItem?.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
    ])
      .then(([loadedCase, loadedWitnesses]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        const requested = new URLSearchParams(window.location.search).get("witness");
        const initial =
          loadedWitnesses.find((item) => item.id === requested)?.id ??
          loadedWitnesses[0]?.id ??
          "";
        setWitnessId(initial);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load intake.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !witnessId) return;
    if (!transcript.trim() && !file) {
      setError("Provide a transcript, an audio recording, or both.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const testimony = await apiFetch<Testimony>(
        `/witnesses/${witnessId}/testimonies`,
        {
          method: "POST",
          token: session.token,
          body: { transcript: transcript.trim() || null },
        },
      );
      setCreated(testimony);

      if (file) {
        const form = new FormData();
        form.append("asset_type", "audio");
        form.append("file", file);
        try {
          await apiFetch<MediaAsset>(`/testimonies/${testimony.id}/media`, {
            method: "POST",
            token: session.token,
            formData: form,
          });
        } catch (caught) {
          setError(
            caught instanceof ApiError
              ? `The testimony was saved, but the audio upload failed: ${caught.message}`
              : "The testimony was saved, but the audio upload failed.",
          );
          return;
        }
      }

      router.push(`/cases/${caseId}/testimonies/${testimony.id}`);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not submit the testimony.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading intake" />
      </div>
    );
  }

  if (!caseItem) {
    return <ErrorNote>{error ?? "Case not found."}</ErrorNote>;
  }

  const selectedWitness = witnesses.find((item) => item.id === witnessId);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/cases/${caseId}`}
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← {caseItem.title}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
          Testimony intake
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
          Record or upload one witness account. The original audio and transcript are
          preserved; later corrections are stored as separate versions.
        </p>
      </div>

      {!isOperator ? (
        <Notice>
          This page is for case operators. Your account can read the case but cannot submit
          testimony.
        </Notice>
      ) : null}

      {witnesses.length === 0 ? (
        <EmptyState
          title="Register a witness first"
          description="A testimony must belong to a witness record so it can be attributed and linked on the timeline."
          action={
            isOperator ? (
              <Link
                href={`/cases/${caseId}`}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
              >
                Go to witnesses
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <Card className="p-5">
            {created ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Badge tone="green">Testimony saved</Badge>
                  <span className="font-mono text-xs text-slate-500">
                    {created.witness_identifier}
                  </span>
                </div>
                <p className="text-sm leading-6 text-slate-600">
                  {error
                    ? "The transcript is stored. You can retry the audio upload from the testimony page."
                    : "Redirecting to the testimony…"}
                </p>
                {error ? <ErrorNote>{error}</ErrorNote> : null}
                <Link
                  href={`/cases/${caseId}/testimonies/${created.id}`}
                  className="inline-flex rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Open testimony
                </Link>
              </div>
            ) : (
              <form className="space-y-5" onSubmit={handleSubmit}>
                <Field label="Witness" htmlFor="witness">
                  <select
                    id="witness"
                    className={inputClass}
                    value={witnessId}
                    onChange={(event) => setWitnessId(event.target.value)}
                    disabled={!isOperator}
                  >
                    {witnesses.map((witness) => (
                      <option key={witness.id} value={witness.id}>
                        {witness.identifier}
                        {witness.display_name ? ` — ${witness.display_name}` : ""}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="Transcript"
                  htmlFor="transcript"
                  hint="Optional when audio is attached. Paste a transcript when audio is unavailable or for testing."
                >
                  <textarea
                    id="transcript"
                    className={`${inputClass} min-h-40`}
                    maxLength={100_000}
                    value={transcript}
                    onChange={(event) => setTranscript(event.target.value)}
                    disabled={!isOperator}
                    placeholder="Paste the witness's account here…"
                  />
                </Field>

                {selectedWitness ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500">Sample transcript:</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!isOperator}
                      onClick={() =>
                        setTranscript(
                          SAMPLE_TRANSCRIPTS[selectedWitness.identifier] ??
                            SAMPLE_TRANSCRIPTS.W001,
                        )
                      }
                    >
                      Fill {selectedWitness.identifier} sample
                    </Button>
                  </div>
                ) : null}

                <Field
                  label="Audio recording"
                  htmlFor="audio"
                  hint="WebM, WAV, MP3, M4A or OGG. The original file is stored unchanged."
                >
                  <input
                    id="audio"
                    type="file"
                    accept="audio/*,.wav,.mp3,.webm,.m4a,.ogg"
                    className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium hover:file:border-slate-400"
                    disabled={!isOperator}
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  />
                </Field>

                {error ? <ErrorNote>{error}</ErrorNote> : null}

                <div className="flex justify-end gap-2">
                  <Link
                    href={`/cases/${caseId}`}
                    className="inline-flex items-center rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-stone-50"
                  >
                    Cancel
                  </Link>
                  <Button
                    type="submit"
                    disabled={!isOperator || submitting || !witnessId}
                  >
                    {submitting ? "Submitting…" : "Submit testimony"}
                  </Button>
                </div>
              </form>
            )}
          </Card>

          <aside className="space-y-3">
            <Card className="p-4">
              <h2 className="text-sm font-semibold text-slate-800">What happens next</h2>
              <ol className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
                <li>1. The testimony and original audio are stored.</li>
                <li>2. A transcript can be corrected without replacing the original.</li>
                <li>3. Analysis and scene questions arrive in Phase 2.</li>
                <li>4. Events enter the timeline only after operator approval.</li>
              </ol>
            </Card>
            <Card className="p-4">
              <h2 className="text-sm font-semibold text-slate-800">Preserved</h2>
              <ul className="mt-3 space-y-1.5 text-xs leading-5 text-slate-600">
                <li>Original audio file</li>
                <li>Original transcript</li>
                <li>Every correction version</li>
                <li>Uploader and timestamp</li>
              </ul>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
