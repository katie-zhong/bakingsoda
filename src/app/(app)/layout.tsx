/**
 * Chrome for every signed-in page: the sidebar from the mockups (your
 * inspiration, projects with status dots, new project, who's signed in).
 * Also the session gate for the (app) group — proxy.ts redirects too,
 * but this layout is what guarantees `user` exists below it.
 */
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { listProjects } from "@/lib/data";
import { STATUS_DOT, STATUS_LABEL } from "@/components/display/labels";
import { createProject } from "./actions";
import { SignOutButton } from "./sign-out-button";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const projects = await listProjects(user.id);

  return (
    <div className="min-h-dvh bg-paper md:grid md:grid-cols-[248px_1fr]">
      <aside className="border-b border-bor bg-white/70 px-4 py-5 backdrop-blur md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-b-0 md:border-r md:px-5 md:py-7">
        <div className="flex items-center justify-between md:block">
          <Link href="/board" className="font-display text-2xl font-bold tracking-tight text-ink">
            bakingsoda<span className="text-accent">.</span>
          </Link>
          <div className="md:hidden">
            <SignOutButton />
          </div>
        </div>

        <nav className="mt-5 flex gap-2 overflow-x-auto text-sm md:mt-8 md:block md:space-y-1 md:overflow-visible">
          <Link href="/board" className="shrink-0 rounded-full px-3 py-1.5 font-medium text-ink hover:bg-paper md:block md:rounded-xl">
            your inspiration
          </Link>
          <Link href="/projects" className="shrink-0 rounded-full px-3 py-1.5 text-ink hover:bg-paper md:block md:rounded-xl">
            all projects
          </Link>
        </nav>

        <p className="mt-6 hidden px-3 text-[11px] font-medium uppercase tracking-[0.14em] text-fnt md:block">projects</p>
        <ul className="mt-2 hidden space-y-0.5 overflow-y-auto md:block">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.slug}`}
                className="flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm text-ink hover:bg-paper"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_DOT[p.status] }} />
                <span className="max-w-[65%] shrink-0 truncate">{p.name}</span>
                <span className="ml-auto min-w-0 truncate text-xs text-fnt">{STATUS_LABEL[p.status]}</span>
              </Link>
            </li>
          ))}
        </ul>

        <form action={createProject} className="mt-3 flex gap-2 md:px-1">
          <input
            name="name"
            required
            placeholder="+ new project"
            aria-label="new project name"
            className="w-full min-w-0 rounded-full border border-transparent bg-transparent px-3 py-1.5 text-sm text-ink placeholder:text-mut hover:border-bor focus:border-ink focus:bg-white focus:outline-none"
          />
        </form>

        <div className="mt-auto hidden items-center justify-between gap-2 pt-6 md:flex">
          <span className="truncate text-sm text-ink">{user.name || user.email}</span>
          <SignOutButton />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
