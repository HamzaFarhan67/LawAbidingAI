import Link from "next/link";

export function caseRef(id: string): string {
  return `C-${id.slice(0, 6).toUpperCase()}`;
}

export function Breadcrumb({
  caseId,
  trail,
}: {
  caseId: string;
  trail: Array<{ label: string; href?: string }>;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-6 flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-widest text-saddle"
    >
      <Link href="/cases" className="hover:text-oxblood">
        Workspace
      </Link>
      <span className="text-saddle/50">/</span>
      <Link href={`/cases/${caseId}`} className="hover:text-oxblood">
        {caseRef(caseId)}
      </Link>
      {trail.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-2">
          <span className="text-saddle/50">/</span>
          {item.href ? (
            <Link href={item.href} className="hover:text-oxblood">
              {item.label}
            </Link>
          ) : (
            <span className="font-semibold text-oxblood">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
