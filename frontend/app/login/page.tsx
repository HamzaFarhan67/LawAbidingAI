"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { Button, ErrorNote, Field, inputClass, Spinner } from "@/components/ui/primitives";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

const DEMO_ACCOUNTS = [
  {
    label: "Operator",
    email: "operator@example.com",
    password: "operator123",
    description: "Full intake and processing access",
  },
  {
    label: "Viewer",
    email: "viewer@example.com",
    password: "viewer123",
    description: "Read-only case access",
  },
];

export default function LoginPage() {
  const { session, ready, signIn } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && session) {
      router.replace("/cases");
    }
  }, [ready, session, router]);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-stone-50">
        <Spinner label="Loading" />
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/cases");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Sign-in failed. Check the API is running.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-stone-50 lg:grid-cols-2">
      <section className="hidden flex-col justify-between border-r border-stone-200 bg-white p-10 lg:flex">
        <Link href="/" className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-9 w-9 place-items-center rounded-md bg-slate-900 text-sm font-semibold text-white"
          >
            LA
          </span>
          <span className="text-sm font-semibold tracking-tight">LawAbidingAI</span>
        </Link>

        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Case workspace
          </p>
          <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-slate-950">
            Understand every account.
            <span className="block text-slate-500">Without deciding the facts.</span>
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            Register witnesses, preserve their testimony, and build a shared chronological
            timeline where overlaps, gaps and disagreements stay visible.
          </p>
        </div>

        <p className="max-w-sm text-xs leading-5 text-slate-500">
          Prototype with fictional data. Generated visualisations are illustrative, not a
          reconstruction of any incident.
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <Link href="/" className="text-sm font-semibold tracking-tight">
              ← LawAbidingAI
            </Link>
          </div>

          <h2 className="mt-6 text-2xl font-semibold tracking-tight text-slate-950 lg:mt-0">
            Sign in
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Use a demo account or your assigned credentials.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <Field label="Email" htmlFor="email">
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                className={inputClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="operator@example.com"
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
              />
            </Field>

            {error ? <ErrorNote>{error}</ErrorNote> : null}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-8 border-t border-stone-200 pt-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Demo accounts
            </p>
            <div className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.label}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError(null);
                  }}
                  className="w-full rounded-md border border-stone-200 bg-white px-3 py-2 text-left transition-colors hover:border-slate-400 hover:bg-stone-50"
                >
                  <span className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">
                      {account.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {account.email}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {account.description} · password {account.password}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            <Link href="/" className="underline decoration-stone-300 underline-offset-2">
              Back to overview
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
