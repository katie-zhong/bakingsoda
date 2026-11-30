/**
 * One artifact, up close, for annotating. Opened from the counter
 * (general notes) or from a project (?p=<projectId>, where new notes
 * default to that project only). Also shows where else it's used and
 * lets you add it to a project stage.
 */
/* eslint-disable @next/next/no-img-element -- snapshots come from any site or Blob */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { artifactPlacements, getArtifact, listAnnotations, listProjects } from "@/lib/data";
import { CommentList } from "@/components/display/annotation-layer";
import { STAGE_LABEL } from "@/components/display/labels";
import { TextSurface } from "@/components/display/text-surface";
import { AnnotationCanvas } from "./canvas";
import { ArtifactActions } from "./artifact-actions";
import { SnapshotTools } from "./snapshot-tools";

export const dynamic = "force-dynamic";

export default async function ArtifactPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { p } = await searchParams;
  const artifact = await getArtifact(user.id, id);
  if (!artifact) notFound();

  const projects = await listProjects(user.id);
  const project = p ? projects.find((x) => x.id === p) ?? null : null;
  const [notes, placements] = await Promise.all([listAnnotations(id, project?.id), artifactPlacements(id)]);

  const hasPicture = Boolean(artifact.snapshotUrl && artifact.snapshotW && artifact.snapshotH);
  // Tall screenshots get a readable crop ratio cap; text cards are 4:3.
  const aspect = hasPicture ? artifact.snapshotH! / artifact.snapshotW! : 0.75;

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 md:px-10 md:py-9">
      <Link href={project ? `/projects/${project.slug}` : "/board"} className="text-sm text-mut hover:text-ink">
        ← {project ? project.name : "your inspiration"}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-fnt">
            {[artifact.author, artifact.platform ?? artifact.kind].filter(Boolean).join(" · ")}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">
            {artifact.title ?? (artifact.kind === "note" ? "note" : artifact.url ?? "untitled")}
          </h1>
          {artifact.url && artifact.kind !== "image" && (
            <a href={artifact.url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm text-mut underline-offset-2 hover:text-ink hover:underline">
              {artifact.url}
            </a>
          )}
        </div>
        <ArtifactActions
          artifactId={artifact.id}
          projects={projects.map((x) => ({ id: x.id, name: x.name }))}
          defaultProjectId={project?.id}
        />
      </div>

      {artifact.kind !== "note" && artifact.kind !== "image" && (
        <div className="mt-4">
          <SnapshotTools artifactId={artifact.id} hasSnapshot={hasPicture} />
        </div>
      )}

      <div className="mt-5">
        <AnnotationCanvas artifactId={artifact.id} projectId={project?.id ?? null} aspect={aspect} initial={notes}>
          {hasPicture ? (
            <img src={artifact.snapshotUrl!} alt={artifact.title ?? ""} className="h-full w-full object-cover" draggable={false} />
          ) : (
            <TextSurface
              label={[artifact.author, artifact.platform ?? artifact.kind].filter(Boolean).join(" · ")}
              title={artifact.title}
              body={artifact.description}
            />
          )}
        </AnnotationCanvas>
        <CommentList annotations={notes} />
      </div>

      {placements.length > 0 && (
        <p className="mt-8 text-sm text-mut">
          in{" "}
          {placements.map((pl, i) => (
            <span key={`${pl.projectId}-${pl.stage}`}>
              {i > 0 && ", "}
              <Link href={`/projects/${pl.slug}`} className="text-ink underline-offset-2 hover:underline">
                {pl.name}
              </Link>{" "}
              <span className="text-fnt">({STAGE_LABEL[pl.stage]})</span>
            </span>
          ))}
        </p>
      )}
    </main>
  );
}
