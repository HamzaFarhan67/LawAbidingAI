"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Spinner,
  inputClass,
} from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, processingMeta, roleLabel } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary, Testimony, Witness } from "@/types/api";

export default function CasePage() {
  const params = useParams<{ caseId: string }>();
  const caseId = params.caseId;
  const { session } = useSession();
  const [caseItem, setCaseItem] = useState<CaseSummary | null>(null);
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWitnessForm, setShowWitnessForm] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [savingWitness, setSavingWitness] = useState(false);

  const isOperator = caseItem?.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      apiFetch<CaseSummary>(`/cases/${caseId}`, { token: session.token }),
      apiFetch<Witness[]>(`/cases/${caseId}/witnesses`, { token: session.token }),
      apiFetch<Testimony[]>(`/cases/${caseId}/testimonies`, { token: session.token }),
    ])
      .then(([loadedCase, loadedWitnesses, loadedTestimonies]) => {
        if (!active) return;
        setCaseItem(loadedCase);
        setWitnesses(loadedWitnesses);
        setTestimonies(loadedTestimonies);
      })
      .catch((caught) => {
        if (active) {
          setError(caught instanceof ApiError ? caught.message : "Could not load the case.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, session]);

  async function handleAddWitness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSavingWitness(true);
    setError(null);
    try {
      const created = await apiFetch<Witness>(`/cases/${caseId}/witnesses`, {
        method: "POST",
        token: session.token,
        body: { display_name: displayName.trim() || null },
      });
      setWitnesses((current) => [...current, created]);
      setDisplayName("");
      setShowWitnessForm(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not add the witness.");
    } finally {
      setSavingWitness(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12">
        <Spinner label="Loading case" />
      </div>
    );
  }

  if (error && !caseItem) {
    return (
      <div className="space-y-4">
        <ErrorNote>{error}</ErrorNote>
        <Link href="/cases" className="text-sm text-slate-600 underline underline-offset-2">
          Back to cases
        </Link>
      </div>
    );
  }

  if (!caseItem) return null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/cases"
          className="text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          ← All cases
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              {caseItem.title}
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              {caseItem.description || "No description."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={isOperator ? "blue" : "neutral"}>
              {roleLabel(caseItem.role)}
            </Badge>
            <Badge tone="green">Active</Badge>
          </div>
        </div>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Witnesses
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{witnesses.length}</p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Testimonies
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {testimonies.length}
          </p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Timeline status
          </p>
          <p className="mt-1 text-sm font-medium text-slate-700">
            {testimonies.length > 0 ? "Extract events from a testimony" : "No events yet"}
          </p>
          <Link
            href={`/cases/${caseId}/timeline`}
            className="mt-2 inline-block text-xs font-medium text-slate-700 underline underline-offset-2"
          >
            Open timeline
          </Link>
        </Card>
      </div>

      <section className="space-y-3" aria-labelledby="witnesses-heading">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="witnesses-heading"
            className="text-sm font-semibold uppercase tracking-wide text-slate-500"
          >
            Witnesses
          </h2>
          {isOperator ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowWitnessForm((value) => !value)}
            >
              {showWitnessForm ? "Cancel" : "Add witness"}
            </Button>
          ) : null}
        </div>

        {showWitnessForm && isOperator ? (
          <Card className="p-4">
            <form className="flex flex-wrap items-end gap-3" onSubmit={handleAddWitness}>
              <div className="min-w-56 flex-1">
                <Field
                  label="Display name (optional)"
                  htmlFor="witness-name"
                  hint="Witness identifiers are assigned automatically (W001, W002…)."
                >
                  <input
                    id="witness-name"
                    className={inputClass}
                    maxLength={120}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="Witness 1"
                  />
                </Field>
              </div>
              <Button type="submit" disabled={savingWitness}>
                {savingWitness ? "Adding…" : "Add witness"}
              </Button>
            </form>
          </Card>
        ) : null}

        {witnesses.length === 0 ? (
          <EmptyState
            title="No witnesses registered"
            description="Add the first witness to begin testimony intake."
            action={
              isOperator ? (
                <Button onClick={() => setShowWitnessForm(true)}>Add witness</Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {witnesses.map((witness) => (
              <li key={witness.id}>
                <Card className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-500">
                      {witness.identifier}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {witness.display_name || "Unnamed witness"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {witness.testimony_count} testimonies
                    </p>
                  </div>
                  {isOperator ? (
                    <Link
                      href={`/cases/${caseId}/intake?witness=${witness.id}`}
                      className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 hover:bg-stone-50"
                    >
                      Start intake
                    </Link>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="testimonies-heading">
        <h2
          id="testimonies-heading"
          className="text-sm font-semibold uppercase tracking-wide text-slate-500"
        >
          Testimonies
        </h2>

        {testimonies.length === 0 ? (
          <EmptyState
            title="No testimonies yet"
            description="Register a witness, then upload or paste their account."
            action={
              isOperator && witnesses.length > 0 ? (
                <Link
                  href={`/cases/${caseId}/intake`}
                  className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Start intake
                </Link>
              ) : undefined
            }
          />
        ) : (
          <Card className="divide-y divide-stone-200">
            {testimonies.map((testimony) => {
              const status = processingMeta(testimony.processing_status);
              return (
                <Link
                  key={testimony.id}
                  href={`/cases/${caseId}/testimonies/${testimony.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-stone-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {testimony.witness_identifier ?? "Witness"} ·{" "}
                      {testimony.effective_transcript
                        ? `${testimony.effective_transcript.slice(0, 80)}${
                            testimony.effective_transcript.length > 80 ? "…" : ""
                          }`
                        : "Audio only"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted {formatDateTime(testimony.submitted_at)}
                    </p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </Link>
              );
            })}
          </Card>
        )}
      </section>
    </div>
  );
}
