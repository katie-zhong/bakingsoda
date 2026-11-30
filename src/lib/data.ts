/**
 * Reads for the private app. Why this exists: pages should not each
 * rebuild the same joins, and every read here is scoped to one user, so
 * a page can never accidentally show someone else's rows.
 *
 * Public reads (the share page) live in src/app/s/ on purpose: they
 * query by share token and visibility, never by the viewer.
 */
import "server-only";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { annotations, artifacts, projectArtifacts, projects, projectTags, tags } from "@/db/schema";

export type Artifact = typeof artifacts.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Annotation = typeof annotations.$inferSelect;
export type Stage = (typeof projectArtifacts.$inferSelect)["stage"];

export const STAGES: Stage[] = ["inspiration", "process", "output"];

/** Everything this user has saved, newest first (the counter). */
export function listArtifacts(userId: string) {
  return db.select().from(artifacts).where(eq(artifacts.userId, userId)).orderBy(desc(artifacts.createdAt));
}

/** Projects for the sidebar and the projects list, with their tags. */
export async function listProjects(userId: string, tag?: string) {
  const rows = await db.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.updatedAt));
  const tagRows = rows.length
    ? await db
        .select({ projectId: projectTags.projectId, name: tags.name })
        .from(projectTags)
        .innerJoin(tags, eq(tags.id, projectTags.tagId))
        .where(inArray(projectTags.projectId, rows.map((p) => p.id)))
    : [];
  const withTags = rows.map((p) => ({
    ...p,
    tags: tagRows.filter((t) => t.projectId === p.id).map((t) => t.name).sort(),
  }));
  return tag ? withTags.filter((p) => p.tags.includes(tag)) : withTags;
}

export async function getProjectBySlug(userId: string, slug: string) {
  const [p] = await db.select().from(projects).where(and(eq(projects.userId, userId), eq(projects.slug, slug)));
  return p ?? null;
}

/** A project's artifacts grouped by stage, oldest first (the timeline). */
export async function projectStages(projectId: string) {
  const rows = await db
    .select({ artifact: artifacts, stage: projectArtifacts.stage, addedAt: projectArtifacts.addedAt })
    .from(projectArtifacts)
    .innerJoin(artifacts, eq(artifacts.id, projectArtifacts.artifactId))
    .where(eq(projectArtifacts.projectId, projectId))
    .orderBy(asc(projectArtifacts.position), asc(projectArtifacts.addedAt));
  return Object.fromEntries(STAGES.map((s) => [s, rows.filter((r) => r.stage === s)])) as Record<
    Stage,
    typeof rows
  >;
}

export async function getArtifact(userId: string, id: string) {
  const [a] = await db.select().from(artifacts).where(and(eq(artifacts.id, id), eq(artifacts.userId, userId)));
  return a ?? null;
}

/**
 * Annotations to show on an artifact. On the counter: the general ones.
 * Inside a project: general ones plus that project's own.
 */
export function listAnnotations(artifactId: string, projectId?: string | null) {
  return db
    .select()
    .from(annotations)
    .where(
      and(
        eq(annotations.artifactId, artifactId),
        projectId
          ? or(isNull(annotations.projectId), eq(annotations.projectId, projectId))
          : isNull(annotations.projectId),
      ),
    )
    .orderBy(asc(annotations.createdAt));
}

/** How many annotations each artifact has, for the little count on cards. */
export async function annotationCounts(artifactIds: string[], projectId?: string) {
  if (!artifactIds.length) return {} as Record<string, number>;
  const rows = await db
    .select({ artifactId: annotations.artifactId, projectId: annotations.projectId })
    .from(annotations)
    .where(inArray(annotations.artifactId, artifactIds));
  const counts: Record<string, number> = {};
  for (const r of rows) {
    if (r.projectId && r.projectId !== projectId) continue;
    counts[r.artifactId] = (counts[r.artifactId] ?? 0) + 1;
  }
  return counts;
}

/** Which projects (and stages) an artifact is already in. */
export function artifactPlacements(artifactId: string) {
  return db
    .select({ projectId: projectArtifacts.projectId, stage: projectArtifacts.stage, name: projects.name, slug: projects.slug })
    .from(projectArtifacts)
    .innerJoin(projects, eq(projects.id, projectArtifacts.projectId))
    .where(eq(projectArtifacts.artifactId, artifactId));
}
