/**
 * Unfurling: paste a URL, get back enough metadata to render a card.
 * Strategy (ADR-0004): classify by hostname first (cheap, reliable),
 * then fetch the page and read OpenGraph/oEmbed tags with a short
 * timeout. Failure is fine — the item saves with a bare URL and the
 * schema tolerates null metadata.
 */
export type Unfurled = {
  /** Matches artifacts.kind: a web page is a link, a direct pdf is a file. */
  kind: "link" | "file";
  title: string | null;
  description: string | null;
  author: string | null;
  platform: string | null;
  imageUrl: string | null;
};

/** Hostname → platform (free text; drives card styling, never a migration). */
export function classify(url: URL): Pick<Unfurled, "kind" | "platform"> {
  const h = url.hostname.replace(/^www\./, "");
  if (url.pathname.endsWith(".pdf")) return { kind: "file", platform: "pdf" };
  if (h === "x.com" || h === "twitter.com") return { kind: "link", platform: "x" };
  if (h.endsWith("pinterest.com")) return { kind: "link", platform: "pinterest" };
  if (h === "youtu.be" || h.endsWith("youtube.com")) return { kind: "link", platform: "youtube" };
  if (h.endsWith("substack.com")) return { kind: "link", platform: "substack" };
  if (h.endsWith("figma.com")) return { kind: "link", platform: "figma" };
  if (h.endsWith("arxiv.org")) return { kind: "link", platform: "arxiv" };
  if (h === "github.com") return { kind: "link", platform: "github" };
  return { kind: "link", platform: h };
}

export async function unfurl(rawUrl: string): Promise<Unfurled> {
  const url = new URL(rawUrl); // throws on garbage — caller handles
  const base: Unfurled = {
    ...classify(url),
    title: null, description: null, author: null, imageUrl: null,
  };
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4000),
      headers: { "user-agent": "bakingsoda-unfurl/0.1" },
    });
    const html = await res.text();
    // Minimal OpenGraph read. Deliberately not a full parser yet —
    // upgrade to one when real-world pages demand it.
    const og = (prop: string) =>
      html.match(
        new RegExp(`<meta[^>]+property=["']og:${prop}["'][^>]+content=["']([^"']*)`, "i"),
      )?.[1] ?? null;
    base.title = og("title") ?? html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? null;
    base.description = og("description");
    base.imageUrl = og("image");
  } catch {
    // Timeout or blocked fetch: save the bare URL, hydrate never. Fine.
  }
  return base;
}
