"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { formatDateTime, roleLabel } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseSummary } from "@/types/api";

export default function CasesPage() {
  const { session } = useSession();
  const router = useRouter();
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const isOperator = session?.user.role === "operator";

  useEffect(() => {
    if (!session) return;
    let active = true;
    apiFetch<CaseSummary[]>("/cases", { token: session.token })
      .then((data) => {
        if (active) setCases(data);
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError ? caught.message : "Could not load cases.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setCreating(true);
    setError(null);
    try {
      const created = await apiFetch<CaseSummary>("/cases", {
        method: "POST",
        token: session.token,
        body: { title: title.trim(), description: description.trim() },
      });
      setCases((current) => [created, ...current]);
      setTitle("");
      setDescription("");
      setShowForm(false);
      router.push(`/cases/${created.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not create the case.");
    } finally {
      setCreating(false);
    }
  }

  const witnessTotal = cases.reduce((sum, item) => sum + item.witness_count, 0);
  const testimonyTotal = cases.reduce((sum, item) => sum + item.testimony_count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Cases</h1>
          <p className="mt-1 text-sm text-slate-600">
            {isOperator
              ? "Every case you can process, review or read."
              : "Cases shared with you for review."}
          </p>
        </div>
        {isOperator ? (
          <Button onClick={() => setShowForm((value) => !value)}>
            {showForm ? "Cancel" : "New case"}
          </Button>
        ) : null}
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {showForm && isOperator ? (
        <Card className="p-5">
          <form className="space-y-4" onSubmit={handleCreate}>
            <Field label="Case title" htmlFor="case-title">
              <input
                id="case-title"
                className={inputClass}
                required
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Incident A — Shop forecourt"
              />
            </Field>
            <Field
              label="Description"
              htmlFor="case-description"
              hint="A neutral summary. Do not record conclusions or findings here."
            >
              <textarea
                id="case-description"
                className={`${inputClass} min-h-24`}
                maxLength={4000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Fictional incident used for demonstration."
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating || title.trim().length === 0}>
                {creating ? "Creating…" : "Create case"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <div className="py-12">
          <Spinner label="Loading cases" />
        </div>
      ) : cases.length === 0 ? (
        <EmptyState
          title="No cases yet"
          description={
            isOperator
              ? "Create a case to register witnesses and begin testimony intake."
              : "No cases have been shared with this account yet."
          }
          action={
            isOperator ? (
              <Button onClick={() => setShowForm(true)}>Create the first case</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Cases
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {cases.length}
              </p>
            </Card>
            <Card className="px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Witnesses
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {witnessTotal}
              </p>
            </Card>
            <Card className="px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Testimonies
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                {testimonyTotal}
              </p>
            </Card>
          </div>

          <ul className="grid gap-3 md:grid-cols-2">
            {cases.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/cases/${item.id}`}
                  className="block h-full rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  <Card className="h-full p-5 transition-colors hover:border-slate-400">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-semibold tracking-tight text-slate-900">
                        {item.title}
                      </h2>
                      <Badge tone={item.role === "operator" ? "blue" : "neutral"}>
                        {roleLabel(item.role)}
                      </Badge>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                      {item.description || "No description."}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="rounded bg-stone-100 px-2 py-1">
                        {item.witness_count} witnesses
                      </span>
                      <span className="rounded bg-stone-100 px-2 py-1">
                        {item.testimony_count} testimonies
                      </span>
                      <span>Updated {formatDateTime(item.updated_at)}</span>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
