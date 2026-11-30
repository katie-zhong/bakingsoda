# architecture

This document is the map. Read it before reading code. Decisions with
tradeoffs live in `docs/decisions/` as ADRs; this file explains *what is
where and why the shape is the shape*.

## the one idea

bakingsoda stores a **provenance graph**:

```
artifacts ──(project_artifacts, stage)──▶ projects
            inspiration → process → output
annotations hang off artifacts (optionally scoped to one project)
```

Everything saved is an artifact; a project arranges artifacts into
three stages (ADR-0006). Pinterest owns the input. GitHub owns the output. bakingsoda owns the
arrow. Every feature — the board, recipe pages, the public profile, the
embed, the future graph view and fork button — is a *view over this
graph*. When deciding where new code goes, ask: is this changing the
graph, or rendering it?

## directory map

```
src/
  db/
    schema.ts        ← the data model. START HERE. heavily commented.
    index.ts         ← database client (Neon over HTTP, serverless-safe)
  proxy.ts           ← every page private unless listed public (ADR-0005)
  lib/
    auth/            ← Neon Auth: server.ts, client.ts, session.ts (who's signed in)
    data.ts          ← private reads, always scoped to one user
    unfurl.ts        ← paste a URL → title/summary/image (oEmbed, then preview tags)
    url.ts           ← urlKey (shared preview cache key) + safeFetch (no private addresses)
    media.ts         ← shrink to WebP, store once by content hash (private Blob, ADR-0007)
    browser-media.ts ← browser side: shrink before upload, "capture what i see"
    id.ts            ← nanoid helper
  components/
    display/         ← display-only pieces shared with public pages:
                       artifact card, annotation layer, text surface, labels
  app/
    page.tsx                 ← landing (public)
    demo/                    ← the clickable prototype, no account (public)
      new-project/           ← click-through of starting a project; proposals listed in its html
    auth/                    ← sign-in / sign-up
    (app)/                   ← signed-in surfaces, share the sidebar chrome
      actions.ts             ← EVERY write: capture, projects, tags, annotations
      capture-bar.tsx        ← paste a link / image / file, capture screen, note
      board/                 ← your inspiration: everything saved, masonry
      projects/              ← list (tag filter) and [slug] = three stages
      a/[id]/                ← one artifact up close: pen, stickies, comments
    s/[token]/               ← share page: one project, read-only (public)
    m/[...path]/             ← serves stored files from the private store (ADR-0007)
    u/[handle]/, embed/      ← public profile + embed (still stubs)
    api/auth/[...path]/      ← forwards to Neon Auth, same-origin cookies
scripts/migrate.mjs          ← npm run db:migrate (Neon HTTP driver)
docs/decisions/              ← ADRs
```

Route groups: `(app)` wraps authenticated pages in shared chrome
(sidebar, paste bar) without affecting URLs. `u/` and `embed/` are
public and deliberately share **zero** components with the private app —
public surfaces must never accidentally render private data because a
component defaulted the wrong way.

## request flows worth knowing

**Capture ("paste anything"):** the capture bar calls the `saveLink`
server action → it cleans the URL into a `urlKey` and checks
`link_previews` → on a miss, unfurls (oEmbed, then preview tags),
downloads the preview image, shrinks it and stores it once by content
hash → copies the text into a new `artifacts` row (plus a
`project_artifacts` row when pasted into a stage). Images, files and
screen captures go through `saveUpload` and never touch the shared
cache. Unfurling runs inline; the queue seam is in ADR-0004.

**Share:** `/s/<token>` looks a project up by its unguessable token,
404s if it's private, and draws only annotations scoped to that
project, using the same display components as the editor.

**Embed:** a portfolio site includes our script tag → the script
injects an iframe pointing at `/embed/[handle]` → that route renders
only `visibility = public` rows and ships with long cache lifetimes
(see ADR-0003). Read-heavy, rarely-changing, perfect cache candidate.

## scaling posture (the pre-plan, honestly labeled)

The app is **stateless** — all state is in Postgres — so it scales
horizontally on Vercel with zero work. The two seams that flex when
thousands of users show up, documented but *deliberately not built yet*:

1. **Unfurl queue.** Inline unfurling blocks a request for ~1s per
   paste. Fine at small scale. At volume, `/api/unfurl` enqueues and a
   worker fills metadata in; the schema already tolerates null metadata,
   so this swap touches one file.
2. **Embed caching.** `/embed/*` responses are cacheable per-handle and
   invalidated when that user publishes. This is what survives someone's
   launch-day traffic, because the spike hits the embed, not the app.

Building these before they're needed would be cosplay. Knowing exactly
where they go is engineering.

## invariants

- **Private by default.** Every `visibility` column defaults `private`.
- **Nobody types dates.** `startedAt`/`finishedAt` derive from activity.
- **Auto-extraction proposes, the user disposes.** `autoExtracted`
  ingredients render with ✓ keep / ✕ until `confirmed`.
- **Public surfaces render public rows only,** enforced in queries, not
  in components.
