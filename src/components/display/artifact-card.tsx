/**
 * One saved thing, as a card. Shared by the counter, the project page
 * and the share page (display-only: props in, markup out, no fetching).
 *
 * With a snapshot it leads with the picture; without one it draws a
 * text card from what we know (title, summary, site) — the "mockup"
 * fallback from the plan, so a save never looks broken.
 */
/* eslint-disable @next/next/no-img-element -- snapshots come from any site or Blob; next/image would need every host listed */
import Link from "next/link";
import { ago } from "./labels";

export type CardArtifact = {
  id: string;
  kind: "link" | "image" | "file" | "note";
  url: string | null;
  title: string | null;
  description: string | null;
  author: string | null;
  platform: string | null;
  snapshotUrl: string | null;
  snapshotW: number | null;
  snapshotH: number | null;
  createdAt: Date | string;
};

function hostOf(url: string | null) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

export function ArtifactCard({
  artifact: a,
  href,
  noteCount = 0,
  footer,
  time = a.createdAt,
}: {
  artifact: CardArtifact;
  href?: string;
  noteCount?: number;
  footer?: React.ReactNode;
  time?: Date | string;
}) {
  const source = a.kind === "note" ? "note" : a.kind === "image" ? "image" : [a.platform ?? hostOf(a.url)].filter(Boolean).join(" · ");
  const isPost = a.platform === "x" && !a.title && a.description;
  const body = (
    <>
      {a.snapshotUrl && (
        <div
          className="relative overflow-hidden rounded-xl bg-paper"
          style={{ aspectRatio: a.snapshotW && a.snapshotH ? `${a.snapshotW} / ${Math.min(a.snapshotH, a.snapshotW * 1.6)}` : "16 / 10" }}
        >
          <img src={a.snapshotUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
        </div>
      )}
      <div className={a.snapshotUrl ? "mt-3" : ""}>
        <p className="text-xs text-fnt">
          {a.author && <span className="font-medium text-ink">{a.author}</span>}
          {a.author && source ? " · " : ""}
          {source}
        </p>
        {isPost ? (
          <p className="mt-1.5 line-clamp-6 text-[15px] leading-snug text-ink">{a.description}</p>
        ) : a.kind === "note" ? (
          <>
            {a.title && <p className="mt-1.5 font-semibold text-ink">{a.title}</p>}
            <p className="mt-1.5 line-clamp-8 whitespace-pre-wrap text-sm leading-relaxed text-ink">{a.description}</p>
          </>
        ) : (
          <>
            <p className="mt-1 line-clamp-3 font-semibold leading-snug text-ink">
              {a.title ?? hostOf(a.url) ?? "untitled"}
            </p>
            {!a.snapshotUrl && a.description && (
              <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-mut">{a.description}</p>
            )}
          </>
        )}
      </div>
    </>
  );

  return (
    <article className="break-inside-avoid rounded-2xl bg-white p-4 shadow-card">
      {href ? (
        <Link href={href} className="block">
          {body}
        </Link>
      ) : (
        body
      )}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-fnt">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {noteCount > 0 && (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">
              {noteCount} {noteCount === 1 ? "note" : "notes"}
            </span>
          )}
          {footer}
        </div>
        <time dateTime={new Date(time).toISOString()} className="shrink-0">
          {ago(time)}
        </time>
      </div>
    </article>
  );
}
