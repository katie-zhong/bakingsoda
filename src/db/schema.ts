/**
 * bakingsoda — data model
 * ------------------------------------------------------------------
 * The core idea is the PROVENANCE GRAPH: what inspired a project, how
 * it was made, and what came out of it. Everything you save is an
 * ARTIFACT, and a project arranges artifacts into three stages:
 *
 *   inspiration  →  process  →  output
 *
 * The same artifact can sit in many projects and many stages, or in
 * none (the general inspiration bucket). Notes, ink and stickies are
 * ANNOTATIONS on an artifact. See ADR-0006 for why the model is shaped
 * this way, and what it replaced.
 *
 * Conventions:
 *  - Our ids are nanoid text (safe in URLs, leak nothing). User ids are
 *    uuids because they come from Neon Auth's `neon_auth.user` table.
 *  - Timestamps are timestamptz (UTC). Nobody types dates: the timeline
 *    is `project_artifacts.added_at`.
 *  - Enums are pgEnum so the database rejects invalid states.
 *  - `data` jsonb columns hold shape-specific detail (stroke points,
 *    sticky geometry). They are validated with zod where written.
 */
import {
  pgTable,
  pgSchema,
  pgEnum,
  text,
  integer,
  jsonb,
  uuid,
  timestamp,
  index,
  uniqueIndex,
  primaryKey,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/* ------------------------------------------------------------------ */
/* users — owned by Neon Auth (ADR-0005). Declared here only so our    */
/* tables can reference it. Never migrate or write it ourselves.       */
/* ------------------------------------------------------------------ */
const neonAuth = pgSchema("neon_auth");
export const authUsers = neonAuth.table("user", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  image: text("image"),
});

const userId = (name = "user_id") =>
  uuid(name).notNull().references(() => authUsers.id, { onDelete: "cascade" });

/* ------------------------------------------------------------------ */
/* Enums — the vocabulary of the app                                   */
/* ------------------------------------------------------------------ */

/** Project lifecycle. Labels live in components/display/labels.ts. */
export const projectStatus = pgEnum("project_status", [
  "fermenting", // shown as "collecting inspiration"
  "in_the_oven", // shown as "in the oven" — actively building
  "fully_baked", // shown as "ready to serve" — finished
  "flat", // shown as "orphaned" — set aside, no shame
]);

/**
 * Private by default. `unlisted` = anyone with the share link (an
 * unguessable /s/<token> URL). `public` = also on the profile.
 */
export const visibility = pgEnum("visibility", ["private", "unlisted", "public"]);

/** Where an artifact sits in a project. */
export const stage = pgEnum("stage", ["inspiration", "process", "output"]);

/**
 * What an artifact is. Deliberately coarse: `platform` (substack, x,
 * youtube…) carries the finer flavor as free text, so a new site never
 * needs a migration.
 */
export const artifactKind = pgEnum("artifact_kind", [
  "link", // a web page; url is the page
  "image", // a pasted or dropped image; url is the stored file
  "file", // a pdf, video, etc.; url is the stored file
  "note", // a written note; description is the body, no url
]);

/** Where an artifact's picture came from. Null = we draw a card from text. */
export const snapshotSource = pgEnum("snapshot_source", [
  "link_preview", // the page's own preview image (og:image, oEmbed thumbnail)
  "screen_capture", // what was on the user's screen when they saved it
  "upload", // the user pasted or dropped the image itself
]);

/** Annotation types. `voice` is planned: add it here, no other change. */
export const annotationKind = pgEnum("annotation_kind", ["ink", "sticky", "comment"]);

/* ------------------------------------------------------------------ */
/* profiles — what Neon Auth doesn't store: the public handle and bio  */
/* ------------------------------------------------------------------ */
export const profiles = pgTable(
  "profiles",
  {
    userId: userId().primaryKey(),
    /** URL identity: bakingsoda.dev/@handle */
    handle: text("handle").notNull(),
    bio: text("bio"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("profiles_handle_idx").on(t.handle)],
);

/* ------------------------------------------------------------------ */
/* artifacts — anything saved: inspiration, process, or output         */
/* ------------------------------------------------------------------ */
export const artifacts = pgTable(
  "artifacts",
  {
    id: text("id").primaryKey(),
    userId: userId(),
    kind: artifactKind("kind").notNull(),
    /** The web page for a link; the stored file for an image or file. */
    url: text("url"),
    title: text("title"),
    /** The page summary for a link; the body text for a note. */
    description: text("description"),
    author: text("author"), // e.g. @sailorhg
    platform: text("platform"), // substack, x, pinterest, arxiv…
    /** The picture we show and annotate. Width/height keep its aspect. */
    snapshotUrl: text("snapshot_url"),
    snapshotSource: snapshotSource("snapshot_source"),
    snapshotW: integer("snapshot_w"),
    snapshotH: integer("snapshot_h"),
    createdAt: createdAt(),
  },
  (t) => [
    // The general board is "this user's artifacts, newest first".
    index("artifacts_user_created_idx").on(t.userId, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ */
/* projects — the work itself                                          */
/* ------------------------------------------------------------------ */
export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: userId(),
    /** URL identity for public projects: /@handle/slug */
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    status: projectStatus("status").notNull().default("fermenting"),
    visibility: visibility("visibility").notNull().default("private"),
    /** Unguessable id for the share link (/s/<token>). Rotate to revoke. */
    shareToken: text("share_token").notNull(),
    /** Hero media is just one of the project's artifacts. */
    coverArtifactId: text("cover_artifact_id").references(
      (): AnyPgColumn => artifacts.id,
      { onDelete: "set null" },
    ),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("projects_user_slug_idx").on(t.userId, t.slug),
    uniqueIndex("projects_share_token_idx").on(t.shareToken),
  ],
);

/* ------------------------------------------------------------------ */
/* project_artifacts — the edge that makes this a graph                */
/* ------------------------------------------------------------------ */
/**
 * One row per (project, artifact, stage). An artifact can be in many
 * projects and in several stages of one project; an artifact with no
 * rows here lives only in the general inspiration bucket. `stage` is
 * required, so anything in a project always has a stage.
 */
export const projectArtifacts = pgTable(
  "project_artifacts",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    stage: stage("stage").notNull(),
    /** User-controlled order within the stage. */
    position: integer("position").notNull().default(0),
    /** Doubles as the timeline: when this entered the project. */
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.artifactId, t.stage] }),
    index("project_artifacts_artifact_idx").on(t.artifactId), // reverse traversal
  ],
);

/* ------------------------------------------------------------------ */
/* annotations — ink, stickies and comments on an artifact             */
/* ------------------------------------------------------------------ */
/**
 * Attached to the artifact, so notes on general inspiration work with
 * no project at all. `project_id` set = the note only shows inside that
 * project (and on its share page); null = it follows the artifact.
 *
 * Positions in `data` are 0–1 fractions of the snapshot, so they land
 * in the same place at any screen width.
 *   ink:     { points: [x, y, pressure][], color, size }
 *   sticky:  { x, y, w, h, color }        body = the text
 *   comment: { x, y }                     body = the text
 *   voice (later): { x, y, audioUrl, durationMs }
 */
export const annotations = pgTable(
  "annotations",
  {
    id: text("id").primaryKey(),
    artifactId: text("artifact_id")
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    authorId: userId("author_id"),
    kind: annotationKind("kind").notNull(),
    body: text("body"),
    data: jsonb("data").notNull().default({}),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("annotations_artifact_idx").on(t.artifactId, t.projectId)],
);

/* ------------------------------------------------------------------ */
/* tags — per user, applied to projects for filtering and search       */
/* ------------------------------------------------------------------ */
export const tags = pgTable(
  "tags",
  {
    id: text("id").primaryKey(),
    userId: userId(),
    name: text("name").notNull(), // stored lowercase, no '#'
  },
  (t) => [uniqueIndex("tags_user_name_idx").on(t.userId, t.name)],
);

export const projectTags = pgTable(
  "project_tags",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.tagId] }),
    index("project_tags_tag_idx").on(t.tagId), // "all projects tagged x"
  ],
);

/* ------------------------------------------------------------------ */
/* link_previews — shared cache of what a URL looks like               */
/* ------------------------------------------------------------------ */
/**
 * Keyed by the cleaned-up URL (tracking params stripped, host
 * lowercased). When anyone saves a link we already know, we skip the
 * fetch and reuse the stored image. Holds public page metadata ONLY:
 * screen captures and uploads never go here, because they can show
 * private screens. Artifacts copy the text fields, so one user editing
 * a title never changes anyone else's.
 */
export const linkPreviews = pgTable("link_previews", {
  urlKey: text("url_key").primaryKey(),
  title: text("title"),
  description: text("description"),
  author: text("author"),
  platform: text("platform"),
  /** Stored once in Blob under a content hash, shared by every saver. */
  imageUrl: text("image_url"),
  imageW: integer("image_w"),
  imageH: integer("image_h"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});
