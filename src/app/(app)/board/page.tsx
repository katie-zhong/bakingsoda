/**
 * Your inspiration — everything you've saved, newest first, in a masonry
 * grid. Design contract: Figma "01 · the board". Paste or drop anywhere
 * on the page to save. Cards open the annotation view.
 */
import { requireUser } from "@/lib/auth/session";
import { annotationCounts, listArtifacts } from "@/lib/data";
import { ArtifactCard } from "@/components/display/artifact-card";
import { CaptureBar } from "../capture-bar";
import { StartProject } from "../start-project";

export const dynamic = "force-dynamic";

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ only?: string }> }) {
  const user = await requireUser();
  const { only } = await searchParams;
  const all = await listArtifacts(user.id);
  const counts = await annotationCounts(all.map((a) => a.id));
  const platforms = [...new Set(all.map((a) => (a.kind === "link" ? a.platform : a.kind)).filter(Boolean))] as string[];
  const shown = only ? all.filter((a) => (a.kind === "link" ? a.platform : a.kind) === only) : all;

  return (
    <main className="px-4 py-6 md:px-10 md:py-9">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-ink">your inspiration</h1>
        <StartProject />
      </div>
      <CaptureBar global placeholder="paste anything — a tweet, a pin, a substack post, a pdf" />

      {platforms.length > 1 && (
        <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="filter by source">
          <a href="/board" className={`rounded-full px-3.5 py-1.5 ${!only ? "bg-ink text-white" : "border border-bor bg-white text-ink"}`}>
            everything
          </a>
          {platforms.map((p) => (
            <a
              key={p}
              href={`/board?only=${encodeURIComponent(p)}`}
              className={`rounded-full px-3.5 py-1.5 ${only === p ? "bg-ink text-white" : "border border-bor bg-white text-ink"}`}
            >
              {p}
            </a>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-bor p-10 text-center">
          <p className="font-display text-xl font-bold text-ink">nothing saved yet</p>
          <p className="mt-2 text-sm text-mut">
            paste a link anywhere on this page, drop an image, or write a note. it all lands here.
          </p>
        </div>
      ) : (
        <div className="mt-6 columns-1 gap-4 sm:columns-2 xl:columns-3 2xl:columns-4 [&>*]:mb-4">
          {shown.map((a) => (
            <ArtifactCard key={a.id} artifact={a} href={`/a/${a.id}`} noteCount={counts[a.id]} />
          ))}
        </div>
      )}
    </main>
  );
}
