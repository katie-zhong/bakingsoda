/**
 * Every write the private app makes. Why one file: each action starts
 * the same way — who is signed in, do they own this — and keeping them
 * together makes a missing ownership check easy to spot in review.
 */
"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  annotations,
  artifacts,
  linkPreviews,
  projectArtifacts,
  projects,
  projectTags,
  tags,
} from "@/db/schema";
import { requireUserForAction } from "@/lib/auth/session";
import { newId } from "@/lib/id";
import { fetchImage, measure, storageReady, storeFile, storeImage } from "@/lib/media";
import { classify, unfurl } from "@/lib/unfurl";
import { urlKey } from "@/lib/url";

const StageSchema = z.enum(["inspiration", "process", "output"]);
type Placement = { projectId?: string; stage?: z.infer<typeof StageSchema> };

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };
const fail = (e: unknown): ActionResult => {
  console.error("[action failed]", e); // visible in Vercel runtime logs
  return { ok: false, error: e instanceof Error ? e.message : "something went wrong. try again?" };
};

/* ------------------------------------------------------------------ */
/* ownership helpers                                                   */
/* ------------------------------------------------------------------ */

async function ownProject(userId: string, projectId: string) {
  const [p] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.userId, userId)));
  if (!p) throw new Error("that project isn't yours");
  return p;
}

async function ownArtifact(userId: string, artifactId: string) {
  const [a] = await db.select().from(artifacts).where(and(eq(artifacts.id, artifactId), eq(artifacts.userId, userId)));
  if (!a) throw new Error("that isn't yours");
  return a;
}

/** Put a new artifact into a project stage, if the caller asked for one. */
async function place(userId: string, artifactId: string, { projectId, stage }: Placement) {
  if (!projectId) return;
  await ownProject(userId, projectId);
  await db
    .insert(projectArtifacts)
    .values({ projectId, artifactId, stage: StageSchema.parse(stage ?? "inspiration") })
    .onConflictDoNothing();
  await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
}

function refresh() {
  revalidatePath("/", "layout");
}

/* ------------------------------------------------------------------ */
/* capture: links, uploads, screen captures, notes                     */
/* ------------------------------------------------------------------ */

/**
 * Save a pasted link. Checks the shared preview cache first; on a miss,
 * unfurls the page and stores its preview image once (by content hash).
 */
export async function saveLink(input: { url: string } & Placement): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    const raw = input.url.trim().match(/^https?:\/\//i) ? input.url.trim() : `https://${input.url.trim()}`;
    let key: string;
    try {
      key = urlKey(raw);
    } catch {
      return { ok: false, error: "that doesn't look like a link." };
    }

    let [preview] = await db.select().from(linkPreviews).where(eq(linkPreviews.urlKey, key));
    let kind: "link" | "file" = "link";
    // A cached preview with no picture may have been a bad moment (site
    // down, storage misconfigured): try again once it's 10 minutes old.
    const stale = preview && !preview.imageUrl && Date.now() - preview.fetchedAt.getTime() > 10 * 60_000;
    if (!preview || stale) {
      const u = await unfurl(raw).catch((e: Error) => {
        // A private address is refused outright; anything else (DNS, the
        // site being down) still saves the bare link — a card from text.
        if (/isn't public|not a web link|logins/.test(e.message)) throw e;
        console.warn("[unfurl failed]", raw, e.message);
        return { ...classify(new URL(raw)), title: null, description: null, author: null, imageUrl: null };
      });
      kind = u.kind;
      let image: { url: string; w: number | null; h: number | null } | null = null;
      if (u.imageUrl) {
        const buf = await fetchImage(u.imageUrl);
        if (buf && storageReady()) {
          image = await storeImage(buf, "previews").catch((e) => {
            console.error("[preview image not stored]", u.imageUrl, e);
            return null;
          });
        }
        if (buf && !image) {
          // no storage (or it failed): point at the site's own image
          const size = await measure(buf);
          image = { url: u.imageUrl, w: size?.w ?? null, h: size?.h ?? null };
        }
      }
      const fresh = {
        title: u.title,
        description: u.description,
        author: u.author,
        platform: u.platform,
        imageUrl: image?.url ?? null,
        imageW: image?.w ?? null,
        imageH: image?.h ?? null,
        fetchedAt: new Date(),
      };
      [preview] = await db
        .insert(linkPreviews)
        .values({ urlKey: key, ...fresh })
        .onConflictDoUpdate({ target: linkPreviews.urlKey, set: fresh })
        .returning();
    } else if (raw.toLowerCase().split("?")[0].endsWith(".pdf")) {
      kind = "file";
    }

    const id = newId();
    await db.insert(artifacts).values({
      id,
      userId: user.id,
      kind,
      url: raw,
      title: preview.title,
      description: preview.description,
      author: preview.author,
      platform: preview.platform,
      snapshotUrl: preview.imageUrl,
      snapshotSource: preview.imageUrl ? "link_preview" : null,
      snapshotW: preview.imageW,
      snapshotH: preview.imageH,
    });
    await place(user.id, id, input);
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB

/**
 * Save a pasted/dropped file or a screen capture. With `artifactId`, the
 * image becomes the snapshot of an existing artifact instead (e.g. a
 * link whose site blocked previews). Never touches the shared cache:
 * screens can show private things.
 */
export async function saveUpload(form: FormData): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "no file came through." };
    if (file.size > MAX_UPLOAD) return { ok: false, error: "that file is over 4 MB. try a smaller one?" };
    const source = form.get("source") === "screen_capture" ? "screen_capture" : "upload";
    const placement: Placement = {
      projectId: (form.get("projectId") as string) || undefined,
      stage: (form.get("stage") as Placement["stage"]) || undefined,
    };
    const buf = Buffer.from(await file.arrayBuffer());

    const attachTo = form.get("artifactId") as string | null;
    if (attachTo) {
      await ownArtifact(user.id, attachTo);
      const img = await storeImage(buf, "uploads");
      await db
        .update(artifacts)
        .set({ snapshotUrl: img.url, snapshotW: img.w, snapshotH: img.h, snapshotSource: source })
        .where(eq(artifacts.id, attachTo));
      refresh();
      return { ok: true, id: attachTo };
    }

    const id = newId();
    if (file.type.startsWith("image/")) {
      const img = await storeImage(buf, "uploads");
      await db.insert(artifacts).values({
        id,
        userId: user.id,
        kind: "image",
        url: img.url,
        title: source === "screen_capture" ? "screen capture" : file.name.replace(/\.[^.]+$/, "") || null,
        snapshotUrl: img.url,
        snapshotSource: source,
        snapshotW: img.w,
        snapshotH: img.h,
      });
    } else {
      const url = await storeFile(buf, file.name, file.type || "application/octet-stream");
      await db.insert(artifacts).values({
        id,
        userId: user.id,
        kind: "file",
        url,
        title: file.name,
        platform: file.name.split(".").pop()?.toLowerCase() ?? null,
      });
    }
    await place(user.id, id, placement);
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

/** A written note is an artifact too (ADR-0006): no url, body in description. */
export async function saveNote(input: { text: string; title?: string } & Placement): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    const text = input.text.trim();
    if (!text) return { ok: false, error: "the note is empty." };
    const id = newId();
    await db.insert(artifacts).values({
      id,
      userId: user.id,
      kind: "note",
      title: input.title?.trim() || null,
      description: text,
    });
    await place(user.id, id, input);
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteArtifact(artifactId: string): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownArtifact(user.id, artifactId);
    await db.delete(artifacts).where(eq(artifacts.id, artifactId));
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------------------------------------------ */
/* projects                                                            */
/* ------------------------------------------------------------------ */

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 48) || "project";

export async function createProject(form: FormData) {
  const user = await requireUserForAction();
  const name = String(form.get("name") ?? "").trim() || "untitled";
  const base = slugify(name);
  const taken = await db
    .select({ slug: projects.slug })
    .from(projects)
    .where(and(eq(projects.userId, user.id), sql`${projects.slug} like ${base + "%"}`));
  let slug = base;
  for (let n = 2; taken.some((t) => t.slug === slug); n++) slug = `${base}-${n}`;
  await db.insert(projects).values({ id: newId(), userId: user.id, slug, name, shareToken: newId(20) });
  refresh();
  redirect(`/projects/${slug}`);
}

const ProjectPatch = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(["fermenting", "in_the_oven", "fully_baked", "flat"]).optional(),
  visibility: z.enum(["private", "unlisted", "public"]).optional(),
  coverArtifactId: z.string().nullable().optional(),
});

export async function updateProject(projectId: string, patch: z.infer<typeof ProjectPatch>): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownProject(user.id, projectId);
    const set = ProjectPatch.parse(patch);
    if (set.coverArtifactId) await ownArtifact(user.id, set.coverArtifactId);
    await db.update(projects).set({ ...set, updatedAt: new Date() }).where(eq(projects.id, projectId));
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** New share link; the old one stops working. */
export async function rotateShareLink(projectId: string): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownProject(user.id, projectId);
    await db.update(projects).set({ shareToken: newId(20) }).where(eq(projects.id, projectId));
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteProject(projectId: string) {
  const user = await requireUserForAction();
  await ownProject(user.id, projectId);
  // artifacts stay on the counter; only the project and its links go
  await db.delete(projects).where(eq(projects.id, projectId));
  refresh();
  redirect("/board");
}

export async function addToProject(input: { artifactId: string; projectId: string; stage: string }): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownArtifact(user.id, input.artifactId);
    await place(user.id, input.artifactId, { projectId: input.projectId, stage: StageSchema.parse(input.stage) });
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeFromProject(input: { artifactId: string; projectId: string; stage: string }): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownProject(user.id, input.projectId);
    await db
      .delete(projectArtifacts)
      .where(
        and(
          eq(projectArtifacts.projectId, input.projectId),
          eq(projectArtifacts.artifactId, input.artifactId),
          eq(projectArtifacts.stage, StageSchema.parse(input.stage)),
        ),
      );
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------------------------------------------ */
/* tags                                                                */
/* ------------------------------------------------------------------ */

export async function addTag(projectId: string, name: string): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownProject(user.id, projectId);
    const clean = name.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-").slice(0, 40);
    if (!clean) return { ok: false, error: "tags need a name." };
    await db.insert(tags).values({ id: newId(), userId: user.id, name: clean }).onConflictDoNothing();
    const [tag] = await db.select().from(tags).where(and(eq(tags.userId, user.id), eq(tags.name, clean)));
    await db.insert(projectTags).values({ projectId, tagId: tag.id }).onConflictDoNothing();
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeTag(projectId: string, name: string): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownProject(user.id, projectId);
    const [tag] = await db.select().from(tags).where(and(eq(tags.userId, user.id), eq(tags.name, name)));
    if (tag) {
      await db.delete(projectTags).where(and(eq(projectTags.projectId, projectId), eq(projectTags.tagId, tag.id)));
    }
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/* ------------------------------------------------------------------ */
/* annotations                                                         */
/* ------------------------------------------------------------------ */

const frac = z.number().min(0).max(1);
const AnnotationInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("ink"),
    data: z.object({
      points: z.array(z.tuple([frac, frac, z.number().min(0).max(1)])).min(1).max(5000),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      size: z.number().min(1).max(40),
    }),
  }),
  z.object({
    kind: z.literal("sticky"),
    body: z.string().trim().min(1).max(2000),
    data: z.object({ x: frac, y: frac, color: z.string().regex(/^#[0-9a-f]{6}$/i) }),
  }),
  z.object({
    kind: z.literal("comment"),
    body: z.string().trim().min(1).max(2000),
    data: z.object({ x: frac, y: frac }),
  }),
]);

export async function addAnnotation(input: {
  artifactId: string;
  projectId?: string | null;
  annotation: unknown;
}): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await ownArtifact(user.id, input.artifactId);
    if (input.projectId) await ownProject(user.id, input.projectId);
    const a = AnnotationInput.parse(input.annotation);
    const id = newId();
    await db.insert(annotations).values({
      id,
      artifactId: input.artifactId,
      projectId: input.projectId ?? null,
      authorId: user.id,
      kind: a.kind,
      body: "body" in a ? a.body : null,
      data: a.data,
    });
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteAnnotation(id: string): Promise<ActionResult> {
  try {
    const user = await requireUserForAction();
    await db.delete(annotations).where(and(eq(annotations.id, id), eq(annotations.authorId, user.id)));
    refresh();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
