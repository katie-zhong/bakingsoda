/**
 * Recipe view — one project as three stages, left to right:
 * inspiration → process → output. Each stage has its own capture bar,
 * can pull from your inspiration (pick from a menu, or drag from the
 * tray above the columns), and lists its artifacts oldest first, so
 * reading down a column is the timeline. Cards open the annotation view
 * scoped to this project. Design contract: Figma "02 · project".
 */
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { STAGES, annotationCounts, getProjectBySlug, listArtifacts, listProjects, projectStages } from "@/lib/data";
import { ArtifactCard } from "@/components/display/artifact-card";
import { STAGE_HINT, STAGE_LABEL } from "@/components/display/labels";
import { CaptureBar } from "../../capture-bar";
import { ProjectHeader } from "./project-header";
import { AddFromCounter, RemoveFromStage } from "./stage-tools";
import { InspirationTray, StageDropZone } from "./drag-from-inspiration";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const project = await getProjectBySlug(user.id, slug);
  if (!project) notFound();

  const [stages, counter, withTags] = await Promise.all([
    projectStages(project.id),
    listArtifacts(user.id),
    listProjects(user.id),
  ]);
  const tags = withTags.find((p) => p.id === project.id)?.tags ?? [];
  const inProject = STAGES.flatMap((s) => stages[s].map((r) => r.artifact.id));
  const counts = await annotationCounts(inProject, project.id);
  const label = (a: (typeof counter)[number]) =>
    (a.title ?? a.description ?? a.url ?? "untitled").slice(0, 70);

  return (
    <main className="px-4 py-6 md:px-10 md:py-9">
      <ProjectHeader project={{ ...project, tags }} />

      <InspirationTray
        items={counter
          .filter((a) => !inProject.includes(a.id))
          .slice(0, 40)
          .map((a) => ({ id: a.id, label: label(a), source: a.kind === "link" ? a.platform : a.kind, snapshotUrl: a.snapshotUrl }))}
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        {STAGES.map((stage, i) => {
          const rows = stages[stage];
          const here = new Set(rows.map((r) => r.artifact.id));
          return (
            <section key={stage} aria-labelledby={`stage-${stage}`} className="min-w-0">
              <StageDropZone projectId={project.id} stage={stage}>
                <div className="mb-3 flex items-baseline gap-2 px-1">
                  <span className="font-mono text-xs text-fnt">0{i + 1}</span>
                  <h2 id={`stage-${stage}`} className="font-display text-lg font-bold text-ink">
                    {STAGE_LABEL[stage]}
                  </h2>
                  <span className="text-xs text-fnt">{STAGE_HINT[stage]}</span>
                </div>
                <CaptureBar
                  projectId={project.id}
                  stage={stage}
                  placeholder={stage === "output" ? "paste where it lives now" : "paste a link or image"}
                />
                <AddFromCounter
                  projectId={project.id}
                  stage={stage}
                  options={counter.filter((a) => !here.has(a.id)).map((a) => ({ id: a.id, label: label(a) }))}
                />
                <div className="mt-4 space-y-4">
                  {rows.map(({ artifact, addedAt }) => (
                    <ArtifactCard
                      key={artifact.id}
                      artifact={artifact}
                      time={addedAt}
                      href={`/a/${artifact.id}?p=${project.id}`}
                      noteCount={counts[artifact.id]}
                      footer={<RemoveFromStage projectId={project.id} stage={stage} artifactId={artifact.id} />}
                    />
                  ))}
                  {!rows.length && (
                    <p className="rounded-2xl border border-dashed border-bor px-4 py-6 text-center text-xs text-fnt">
                      nothing here yet
                    </p>
                  )}
                </div>
              </StageDropZone>
            </section>
          );
        })}
      </div>
    </main>
  );
}
