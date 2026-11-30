/**
 * All projects, filterable by tag. Tags are per-user and live on
 * projects (ADR-0006); clicking one filters to /projects?tag=name.
 */
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { listProjects } from "@/lib/data";
import { STATUS_DOT, STATUS_LABEL, VISIBILITY_LABEL, ago } from "@/components/display/labels";
import { createProject } from "../actions";

export const dynamic = "force-dynamic";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const user = await requireUser();
  const { tag } = await searchParams;
  const all = await listProjects(user.id);
  const shown = tag ? all.filter((p) => p.tags.includes(tag)) : all;
  const allTags = [...new Set(all.flatMap((p) => p.tags))].sort();

  return (
    <main className="px-4 py-6 md:px-10 md:py-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-ink">projects</h1>
        <form action={createProject} className="flex gap-2">
          <input
            name="name"
            required
            placeholder="name a new project"
            className="w-56 rounded-full border border-bor bg-white px-4 py-2 text-sm text-ink placeholder:text-fnt focus:border-ink focus:outline-none"
          />
          <button className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white">start</button>
        </form>
      </div>

      {allTags.length > 0 && (
        <nav className="mt-5 flex flex-wrap gap-2 text-sm" aria-label="filter by tag">
          <Link href="/projects" className={`rounded-full px-3.5 py-1.5 ${!tag ? "bg-ink text-white" : "border border-bor bg-white text-ink"}`}>
            all
          </Link>
          {allTags.map((t) => (
            <Link
              key={t}
              href={`/projects?tag=${encodeURIComponent(t)}`}
              className={`rounded-full px-3.5 py-1.5 ${tag === t ? "bg-accent-soft text-accent" : "border border-bor bg-white text-ink"}`}
            >
              #{t}
            </Link>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <p className="mt-10 text-sm text-mut">
          {tag ? `nothing tagged #${tag} yet.` : "no projects yet. name one above to start."}
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.slug}`} className="block rounded-2xl bg-white p-5 shadow-card">
                <div className="flex items-center gap-2 text-xs text-mut">
                  <span className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[p.status] }} />
                  {STATUS_LABEL[p.status]}
                  <span className="ml-auto text-fnt">{VISIBILITY_LABEL[p.visibility]}</span>
                </div>
                <p className="mt-2 font-display text-xl font-bold text-ink">{p.name}</p>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-mut">{p.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  {p.tags.map((t) => (
                    <span key={t} className="rounded-full bg-paper px-2.5 py-0.5 text-mut">
                      #{t}
                    </span>
                  ))}
                  <span className="ml-auto text-fnt">{ago(p.updatedAt)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
