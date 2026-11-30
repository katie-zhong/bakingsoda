# ADR-0006: one artifacts table, three stages, annotations on the artifact

**Status:** accepted · 2026-11-30 · supersedes the table layout in ADR-0002
(the provenance-graph idea in ADR-0002 still stands)

## Context
The MVP flow is inspiration → process → output, and every stage holds
the same kind of thing: something saved, with notes, ink and stickies
on it. The scaffold had separate `items` and `artifacts` tables, plus
`events`, `ingredients`, captions and cover columns that the MVP does
not need. Inspiration can also exist with no project at all, and one
piece of inspiration can feed several projects and several stages.

## Decision
- **`artifacts`** holds everything saved, whatever the stage. `kind` is
  coarse (link / image / file / note); `platform` is free text, so a
  new site never needs a migration. Fields double up: `url` is the
  page or the stored file; `description` is the summary or the note.
- **`project_artifacts`** is the edge: one row per (project, artifact,
  stage), so an artifact can be in many projects and several stages.
  No row = general inspiration. `added_at` is the timeline.
- **`annotations`** attach to the artifact, not the edge, because
  general inspiration has no edge. An optional `project_id` scopes a
  note to one project. One table for every kind; shape detail goes in
  `data` jsonb, so voice notes later are one enum value, not a table.
- **`link_previews`** caches page metadata per cleaned URL across all
  users, and preview images are stored once under a content hash.
  Screen captures and uploads are never shared.
- Dropped for the MVP: `events` (a process note is an artifact),
  `ingredients`, `item_tags`, project `how_i_made_it` / `arrangement` /
  derived dates / fork columns, per-artifact visibility.

## Consequences
- One card component and one annotation canvas serve all three stages.
- The arrow is a `stage` column, not separate table names; queries say
  `where stage = 'output'` instead of reading a different table.
- A general note on an artifact shows in every project holding it; the
  share page shows only notes scoped to that project.
- jsonb is not checked by the database; writes go through zod.
