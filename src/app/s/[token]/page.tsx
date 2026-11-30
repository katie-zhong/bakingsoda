/**
 * The share page: one project, read-only, as one link —
 * inspiration → process → output, with that project's notes drawn on.
 *
 * PUBLIC SURFACE. Rules (ARCHITECTURE.md invariants):
 *  - looked up by the unguessable share token, never by the viewer
 *  - private projects 404, even with a valid token
 *  - only annotations scoped to THIS project are shown; general notes
 *    on an artifact can be about something else entirely
 *  - imports display-only components; nothing here can write
 */
/* eslint-disable @next/next/no-img-element -- snapshots come from any site or Blob */
import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { annotations, artifacts, authUsers, projectArtifacts, projects } from "@/db/schema";
import { AnnotationLayer, CommentList, type AnnotationRow } from "@/components/display/annotation-layer";
import { TextSurface } from "@/components/display/text-surface";
import { STAGE_HINT, STAGE_LABEL, STATUS_DOT, STATUS_LABEL, ago } from "@/components/display/labels";

export const revalidate = 60;

const STAGES = ["inspiration", "process", "output"] as const;

const load = cache(async (token: string) => {
  const [row] = await db
    .select({ project: projects, owner: authUsers.name })
    .from(projects)
    .innerJoin(authUsers, eq(authUsers.id, projects.userId))
    .where(and(eq(projects.shareToken, token), ne(projects.visibility, "private")));
  if (!row) return null;
  const items = await db
    .select({ artifact: artifacts, stage: projectArtifacts.stage, addedAt: projectArtifacts.addedAt })
    .from(projectArtifacts)
    .innerJoin(artifacts, eq(artifacts.id, projectArtifacts.artifactId))
    .where(eq(projectArtifacts.projectId, row.project.id))
    .orderBy(asc(projectArtifacts.position), asc(projectArtifacts.addedAt));
  const notes = items.length
    ? await db
        .select({ id: annotations.id, artifactId: annotations.artifactId, kind: annotations.kind, body: annotations.body, data: annotations.data })
        .from(annotations)
        .where(
          and(
            eq(annotations.projectId, row.project.id),
            inArray(annotations.artifactId, items.map((i) => i.artifact.id)),
          ),
        )
        .orderBy(asc(annotations.createdAt))
    : [];
  return { ...row, items, notes };
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const data = await load((await params).token);
  if (!data) return { title: "bakingsoda" };
  return {
    title: `${data.project.name} — bakingsoda`,
    description: data.project.description ?? `what inspired it, how it got made, and what came out — by ${data.owner}`,
    robots: data.project.visibility === "unlisted" ? { index: false } : undefined,
  };
}

function hostOf(url: string | null) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const data = await load((await params).token);
  if (!data) notFound();
  const { project: p, owner, items, notes } = data;

  return (
    <main className="min-h-dvh bg-paper px-4 py-8 md:px-10 md:py-12">
      <header className="mx-auto max-w-6xl">
        <p className="flex items-center gap-2 text-sm text-mut">
          <span className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[p.status] }} />
          {STATUS_LABEL[p.status]} · by {owner}
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-ink md:text-5xl">{p.name}</h1>
        {p.description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-mut">{p.description}</p>}
      </header>

      <div className="mx-auto mt-10 grid max-w-6xl gap-8 lg:grid-cols-3">
        {STAGES.map((stage, i) => {
          const rows = items.filter((r) => r.stage === stage);
          return (
            <section key={stage} aria-labelledby={`s-${stage}`} className="min-w-0">
              <div className="mb-4 flex items-baseline gap-2">
                <span className="font-mono text-xs text-fnt">0{i + 1}</span>
                <h2 id={`s-${stage}`} className="font-display text-xl font-bold text-ink">
                  {STAGE_LABEL[stage]}
                </h2>
                <span className="text-xs text-fnt">{STAGE_HINT[stage]}</span>
              </div>
              <div className="space-y-5">
                {rows.map(({ artifact: a, addedAt }) => {
                  const own = notes.filter((n) => n.artifactId === a.id) as AnnotationRow[];
                  const pic = a.snapshotUrl && a.snapshotW && a.snapshotH;
                  const aspect = pic ? a.snapshotH! / a.snapshotW! : 0.75;
                  return (
                    <article key={a.id} className="rounded-2xl bg-white p-4 shadow-card">
                      <p className="text-xs text-fnt">
                        {[a.author, a.kind === "note" ? "note" : a.platform ?? hostOf(a.url)].filter(Boolean).join(" · ")}
                      </p>
                      {(a.title || a.kind !== "note") && (
                        <p className="mt-1 font-semibold leading-snug text-ink">
                          {a.url && a.kind !== "image" ? (
                            <a href={a.url} target="_blank" rel="noreferrer nofollow" className="hover:underline">
                              {a.title ?? hostOf(a.url)}
                            </a>
                          ) : (
                            a.title
                          )}
                        </p>
                      )}
                      {(pic || own.length > 0) && (
                        <div className="relative mt-3 overflow-hidden rounded-xl bg-paper" style={{ aspectRatio: `1 / ${aspect}` }}>
                          {pic ? (
                            <img src={a.snapshotUrl!} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                          ) : (
                            <TextSurface
                              label={[a.author, a.kind === "note" ? "note" : a.platform ?? hostOf(a.url)].filter(Boolean).join(" · ")}
                              title={a.title}
                              body={a.description}
                            />
                          )}
                          <AnnotationLayer annotations={own} aspect={aspect} />
                        </div>
                      )}
                      {!pic && !own.length && a.description && (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{a.description}</p>
                      )}
                      <CommentList annotations={own} />
                      <p className="mt-3 text-right text-xs text-fnt">{ago(addedAt)}</p>
                    </article>
                  );
                })}
                {!rows.length && <p className="text-sm text-fnt">nothing here yet.</p>}
              </div>
            </section>
          );
        })}
      </div>

      <footer className="mx-auto mt-16 max-w-6xl border-t border-bor pt-6 text-sm text-mut">
        made with <Link href="/" className="font-display font-bold text-ink">bakingsoda<span className="text-accent">.</span></Link> — keep track of what inspires you and what you make.
      </footer>
    </main>
  );
}
