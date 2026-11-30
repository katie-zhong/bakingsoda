/**
 * /demo/new-project — a click-through of starting a project, inspiration
 * → process → out in the world, on the ADR-0006 model. It mixes what's
 * built (the project page and header) with what's proposed (starting
 * from counter picks, the wrap-up sheet). The proposals are listed at the
 * top of public/new-project-flow.html. Static sample data, no database;
 * public because everything under /demo is (proxy.ts).
 */
import Link from "next/link";

export const metadata = { title: "bakingsoda — new project flow" };

export default function NewProjectFlowPage() {
  return (
    <main className="prototype-shell">
      <iframe className="prototype-frame" src="/new-project-flow.html" title="bakingsoda new project flow" />
      <Link
        href="/demo"
        className="fixed left-4 top-4 z-10 rounded-full border border-bor bg-white px-4 py-2 text-sm text-ink shadow-card"
      >
        ← the demo
      </Link>
    </main>
  );
}
