# ADR-0007: private Blob store, served through our own /m route

**Status:** accepted · 2026-11-30

## Context
We store three kinds of pictures: link preview images (public pages),
uploads, and screen captures. Screen captures and uploads can show
someone's private screen. The Blob store was created private, and
writing public files to it fails.

## Options considered
- **Public Blob store.** Least code: hand out Blob's own URLs. Anyone
  with a URL can open the file; the content-hash name makes it hard to
  guess but not protected, and there is nowhere to add a check later.
- **Private store + our own route.** Files live privately; we hand out
  `/m/<folder>/<hash>.<ext>` and a route streams them from Blob. More
  code, and the first view of each file runs a function.

## Decision
Private store + `/m` route (`src/app/m/[...path]/route.ts`), in line
with "private by default". `src/lib/media.ts` writes with
`access: "private"` and returns `/m/...` URLs; nothing else knows Blob
URLs exist.

## Consequences
- The route is the one seam for viewer checks. Today it checks only
  that the name is a known folder + sha256, so it is as open as a
  public store — but changing that is one file, not a migration.
- Responses are immutable (content-hash names) and cached for a year
  at the edge, so repeat views don't reach the function.
- Files are served with `nosniff` and a sandboxing CSP, so an uploaded
  html/svg can't run as a page on our domain.
- Stored URLs are relative (`/m/...`), so they work on every domain
  (production, previews, localhost).
