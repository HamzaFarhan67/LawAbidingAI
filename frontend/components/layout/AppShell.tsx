"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Badge, Button, Spinner } from "@/components/ui/primitives";
import { roleLabel } from "@/lib/format";
import { useSession } from "@/lib/session";

export function AppShell({ children }: { children: ReactNode }) {
  const { session, ready, signOut } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (ready && !session) {
      router.replace("/login");
    }
  }, [ready, session, router]);

  if (!ready || !session) {
    return (
      <div className="grid min-h-dvh place-items-center bg-stone-50">
        <Spinner label="Checking your session" />
      </div>
    );
  }

  const isOperator = session.user.role === "operator";

  return (
    <div className="flex min-h-dvh bg-stone-50 text-slate-900">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-stone-200 bg-white md:flex">
        <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
          <Link
            href="/cases"
            className="flex items-center gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-md bg-slate-900 text-sm font-semibold text-white"
            >
              LA
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight">
                LawAbidingAI
              </span>
              <span className="block text-xs text-slate-500">Case workspace</span>
            </span>
          </Link>
        </div>

        <nav aria-label="Workspace" className="flex-1 space-y-1 px-3 py-4">
          <Link
            href="/cases"
            className="block rounded-md bg-stone-100 px-3 py-2 text-sm font-medium text-slate-900"
          >
            Cases
          </Link>
          <Link
            href="/cases"
            className="block rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-stone-100 hover:text-slate-900"
          >
            Timelines <span className="text-[11px] text-slate-400">(per case)</span>
          </Link>
          <span className="block cursor-not-allowed rounded-md px-3 py-2 text-sm text-slate-400">
            Review queue <span className="text-[11px]">(Phase 6)</span>
          </span>
        </nav>

        <div className="border-t border-stone-200 px-5 py-4">
          <p className="text-xs leading-5 text-slate-500">
            Organises accounts. Does not determine what happened.
          </p>
          <p className="mt-2 text-[11px] font-medium text-amber-700">
            Prototype · fictional data
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-stone-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 md:hidden">
            <Link href="/cases" className="text-sm font-semibold tracking-tight">
              LawAbidingAI
            </Link>
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-medium text-slate-700">
              {isOperator ? "Operator workspace" : "Read-only case access"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium leading-tight text-slate-900">
                {session.user.name}
              </p>
              <p className="text-xs text-slate-500">{session.user.email}</p>
            </div>
            <Badge tone={isOperator ? "blue" : "neutral"}>
              {roleLabel(session.user.role)}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                signOut();
                router.replace("/login");
              }}
            >
              Sign out
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
