import Link from "next/link";

const features = [
  {
    title: "One shared chronology",
    body: "Events are ordered by when they were described as happening — not by when a witness was interviewed. Approximate and unknown times stay approximate and unknown.",
  },
  {
    title: "Witness-specific visualisations",
    body: "Each account produces its own short illustrative clip, permanently linked to its transcript, clarifications and reference images. Accounts are never merged into one ‘true’ narrative.",
  },
  {
    title: "A human approves every change",
    body: "The AI proposes events, links and conflicts. A case operator reviews the summary and approves or rejects it. Every approved version is kept.",
  },
];

const steps = [
  { n: "01", label: "Record or upload a testimony" },
  { n: "02", label: "Transcribe and extract scene detail" },
  { n: "03", label: "Ask only essential scene questions" },
  { n: "04", label: "Generate a labelled illustrative clip" },
  { n: "05", label: "Propose, review and approve timeline changes" },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-md bg-slate-900 text-sm font-semibold tracking-tight text-white"
            >
              LA
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-slate-900">
                LawAbidingAI
              </p>
              <p className="text-xs text-slate-500">Multi-witness case timeline</p>
            </div>
          </div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
            Prototype · fictional data
          </span>
          <Link
            href="/login"
            className="hidden rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-stone-50 sm:inline-flex"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16 sm:py-24">
        <section aria-labelledby="hero-title" className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            Kiroween 2026 · Frankenstein
          </p>
          <h1
            id="hero-title"
            className="mt-4 text-4xl font-semibold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl"
          >
            One incident. Every account.
            <span className="block text-slate-500">In order.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600">
            Independent testimonies become structured observations on a single,
            source-linked case timeline. Overlaps, disagreements and gaps stay visible.
            The system organises what witnesses described — it does not decide what
            happened.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#how-it-works"
              className="inline-flex items-center rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-700"
            >
              How it works
            </a>
            <span className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2.5 text-sm text-slate-700">
              <Link href="/login">Operator workspace</Link>
              <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                Phase 1
              </span>
            </span>
          </div>
        </section>

        <section aria-label="Core principles" className="mt-16 grid gap-4 sm:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-lg border border-stone-200 bg-white p-6"
            >
              <h2 className="text-sm font-semibold tracking-tight text-slate-900">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{feature.body}</p>
            </article>
          ))}
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className="mt-20 scroll-mt-8 rounded-lg border border-stone-200 bg-white p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="how-title"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                From testimony to approved timeline
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Witness by witness. The timeline grows; it is never rebuilt from scratch.
              </p>
            </div>
            <span className="rounded-full border border-stone-300 px-3 py-1 text-xs font-medium text-slate-600">
              Mock providers enabled
            </span>
          </div>

          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((step) => (
              <li key={step.n} className="rounded-md border border-stone-200 p-4">
                <span className="font-mono text-xs text-slate-400">{step.n}</span>
                <p className="mt-2 text-sm leading-6 text-slate-700">{step.label}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="limits-title"
          className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-6"
        >
          <h2
            id="limits-title"
            className="text-sm font-semibold tracking-tight text-amber-950"
          >
            What this is not
          </h2>
          <ul className="mt-3 grid gap-2 text-sm leading-6 text-amber-950/80 sm:grid-cols-2">
            <li>Not a reconstruction of the incident.</li>
            <li>Not a credibility assessment.</li>
            <li>Not a determination of guilt or truth.</li>
            <li>Not a source of verified facts.</li>
          </ul>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Illustrative visualisations only. The platform organises accounts; it does not
            determine what happened.
          </p>
          <p className="font-mono text-[11px] text-slate-400">v0.1.0 · Phase 0</p>
        </div>
      </footer>
    </div>
  );
}
