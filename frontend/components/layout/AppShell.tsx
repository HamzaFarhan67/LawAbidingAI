"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Spinner } from "@/components/ui/primitives";
import { roleLabel } from "@/lib/format";
import { useSession } from "@/lib/session";

export function AppShell({ children }: { children: ReactNode }) {
  const { session, ready, signOut } = useSession();
  const router = useRouter();
  const pathname = usePathname() ?? "/cases";

  useEffect(() => {
    if (ready && !session) {
      router.replace("/login");
    }
  }, [ready, session, router]);

  if (!ready || !session) {
    return (
      <div className="grid min-h-dvh place-items-center bg-parchment">
        <Spinner label="Checking your session" />
      </div>
    );
  }

  const caseMatch = pathname.match(/^\/cases\/([^/]+)/);
  const caseId = caseMatch?.[1] ?? null;

  // Presentation view is a focused, jury-facing mode: no workspace chrome,
  // processing controls, review queue or version history.
  if (caseId && pathname.startsWith(`/cases/${caseId}/present`)) {
    return (
      <div className="flex min-h-dvh flex-col bg-parchment text-espresso antialiased">
        <div className="sticky top-0 z-50 border-b border-espresso/20 bg-espresso text-parchment">
          <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-4 px-6">
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest">
              <span className="material-symbols-outlined text-[16px]">slideshow</span>
              Mason &amp; Cole · Presentation view
            </span>
            <Link
              href={`/cases/${caseId}/timeline`}
              className="flex items-center gap-1 rounded-full border border-parchment/30 px-3 py-1 text-[11px] font-medium text-parchment transition-colors hover:bg-parchment/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-parchment"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
              Exit presentation
            </Link>
          </div>
        </div>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    );
  }

  const nav = [
    { label: "Case Files", href: "/cases", active: pathname === "/cases" },
    {
      label: "Witnesses",
      href: caseId ? `/cases/${caseId}` : "/cases",
      active: caseId !== null && pathname === `/cases/${caseId}`,
    },
    {
      label: "Testimonies",
      href: caseId ? `/cases/${caseId}/testimonies` : "/cases",
      active:
        caseId !== null &&
        pathname.startsWith(`/cases/${caseId}/testimonies`) &&
        !pathname.includes("/video"),
    },
    {
      label: "POV Studio",
      href: caseId ? `/cases/${caseId}/pov` : "/cases",
      active: pathname.endsWith("/pov") || pathname.includes("/video"),
    },
    {
      label: "Timeline",
      href: caseId ? `/cases/${caseId}/timeline` : "/cases",
      active: pathname.endsWith("/timeline"),
    },
    {
      label: "Present",
      href: caseId ? `/cases/${caseId}/present` : "/cases",
      active: pathname.endsWith("/present"),
    },
    // Review is operator-only. The backend enforces this; hiding it avoids a dead end.
    ...(session.user.role === "operator"
      ? [
          {
            label: "Review",
            href: caseId ? `/cases/${caseId}/review` : "/cases",
            active:
              caseId !== null && pathname.startsWith(`/cases/${caseId}/review`),
          },
        ]
      : []),
    {
      label: "History",
      href: caseId ? `/cases/${caseId}/versions` : "/cases",
      active:
        caseId !== null && pathname.startsWith(`/cases/${caseId}/versions`),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-parchment text-espresso antialiased">
      <header className="sticky top-0 z-50 w-full border-b border-linen bg-[#F4EDE2]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-8">
            <Link
              href="/cases"
              aria-label="Home"
              className="group flex items-center gap-3 focus:outline-none"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded bg-oxblood font-serif text-lg font-bold text-parchment shadow-sm">
                M
              </div>
              <div className="leading-tight">
                <span className="font-serif text-lg font-bold tracking-wider text-espresso transition-colors group-hover:text-oxblood">
                  MASON &amp; COLE
                </span>
                <span className="-mt-1 block text-[10px] font-semibold uppercase tracking-widest text-saddle">
                  Litigation Counsel
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
              {nav.map((item) =>
                item.active ? (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current="page"
                    className="flex items-center gap-2 rounded-full border border-linen/70 bg-linen/50 px-3.5 py-1.5 font-semibold text-espresso transition-all"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-oxblood" />
                    {item.label}
                  </Link>
                ) : (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="rounded-full px-3.5 py-1.5 text-saddle transition-all hover:bg-linen/25 hover:text-espresso"
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>
          </div>

          <div className="flex items-center gap-5">
            <div className="flex items-center gap-3">
              <div className="hidden text-left lg:block">
                <p className="text-xs font-bold leading-none text-espresso">
                  {session.user.name}
                </p>
                <p className="mt-0.5 text-[11px] leading-tight text-saddle">
                  {roleLabel(session.user.role)}
                </p>
              </div>
              <button
                type="button"
                title="Sign out"
                aria-label="Sign out"
                onClick={() => {
                  signOut();
                  router.replace("/login");
                }}
                className="rounded-full p-1.5 text-saddle transition-colors hover:bg-linen/30 hover:text-espresso"
              >
                <span className="material-symbols-outlined text-[20px]">
                  logout
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="border-b border-linen/70 bg-surface-container-low/50">
        <p className="mx-auto max-w-7xl px-6 py-1.5 text-center text-[11px] leading-5 text-saddle">
          This workspace organises witness accounts. It does not determine what happened.
        </p>
      </div>

      <main className="flex flex-1 flex-col">{children}</main>

      <footer className="mt-12 w-full border-t border-linen/80 bg-[#F4EDE2]/50 py-6 text-center text-xs text-saddle/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 sm:flex-row">
          <p>
            © 2024 Mason &amp; Cole LLP. Confidential Work Product. All Rights
            Reserved.
          </p>
          <div className="flex items-center gap-4 text-[11px]">
            <span>Security Policy</span>
            <span>•</span>
            <span>Audit Trail</span>
            <span>•</span>
            <span>Matter Archival</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
