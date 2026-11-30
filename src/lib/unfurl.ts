/**
 * Unfurling: paste a URL, get back enough metadata to render a card.
 * Strategy (ADR-0004, ADR-0006), first hit wins:
 *   1. oEmbed, for sites that offer it (YouTube, Vimeo, X post text…)
 *   2. preview tags — OpenGraph / Twitter cards, the same data Google,
 *      iMessage and Slack previews use (Substack, Medium, most blogs)
 *   3. the page <title>
 *   4. nothing — the card still saves and offers "capture what i see"
 * Failure is fine: the artifact saves with the bare URL.
 */
import { assertFetchable, safeFetch } from "./url";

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

/** Sites with a public oEmbed endpoint that needs no key. */
function oembedEndpoint(url: URL, platform: string | null): string | null {
  const u = encodeURIComponent(url.toString());
  if (platform === "youtube") return `https://www.youtube.com/oembed?format=json&url=${u}`;
  if (platform === "x") return `https://publish.twitter.com/oembed?omit_script=1&url=${u}`;
  if (url.hostname.endsWith("vimeo.com")) return `https://vimeo.com/api/oembed.json?url=${u}`;
  if (url.hostname.endsWith("open.spotify.com")) return `https://open.spotify.com/oembed?url=${u}`;
  return null;
}

const UA = "Mozilla/5.0 (compatible; bakingsoda-preview/1.0; +https://bakingsoda-kz.vercel.app)";

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .trim();

/** Read <meta property|name="key" content="…"> in either attribute order. */
function meta(html: string, ...keys: string[]): string | null {
  for (const key of keys) {
    const k = key.replace(/[.:]/g, "\\$&");
    const m =
      html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)`, "i")) ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, "i"));
    if (m?.[1]) return decode(m[1]);
  }
  return null;
}

/** Strip tags from oEmbed html (X returns the post as a blockquote). */
const textOf = (html: string) =>
  decode(html.replace(/<a [^>]*>(pic\.twitter\.com[^<]*)<\/a>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));

export async function unfurl(rawUrl: string): Promise<Unfurled> {
  const url = await assertFetchable(rawUrl);
  const out: Unfurled = { ...classify(url), title: null, description: null, author: null, imageUrl: null };
  if (out.kind === "file") {
    out.title = decodeURIComponent(url.pathname.split("/").pop() ?? "") || null;
    return out;
  }

  const oembed = oembedEndpoint(url, out.platform);
  if (oembed) {
    try {
      const res = await fetch(oembed, { signal: AbortSignal.timeout(4000), headers: { "user-agent": UA } });
      if (res.ok) {
        const o = await res.json();
        out.title = o.title || null;
        out.author = o.author_name || null;
        out.imageUrl = o.thumbnail_url || null;
        if (out.platform === "x" && o.html) {
          // a post has no title; its text is the content
          out.description = textOf(o.html).replace(/—\s*.*$/, "").trim() || null;
          out.title = null;
        }
      }
    } catch {
      // fall through to preview tags
    }
  }

  try {
    const res = await safeFetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { "user-agent": UA, accept: "text/html" },
    });
    if (!res.ok) console.warn("[page fetch refused]", url.hostname, res.status);
    if (res.ok && (res.headers.get("content-type") ?? "").includes("html")) {
      // Preview tags live in <head>; never read more than the first 512 KB.
      const html = (await res.text()).slice(0, 512_000);
      const pageTitle = html.match(/<title[^>]*>([^<]*)/i)?.[1];
      out.title ??= meta(html, "og:title", "twitter:title") ?? (pageTitle ? decode(pageTitle) : null);
      out.description ??= meta(html, "og:description", "twitter:description", "description");
      out.author ??= meta(html, "author", "article:author", "twitter:creator");
      const img = meta(html, "og:image:secure_url", "og:image", "twitter:image", "twitter:image:src");
      if (img && !out.imageUrl) out.imageUrl = new URL(img, res.url || url).toString();
      const site = meta(html, "og:site_name");
      if (site && out.platform === url.hostname.replace(/^www\./, "")) out.platform = site.toLowerCase();
    }
  } catch (e) {
    // blocked, slow or not html: keep what oEmbed gave us
    console.warn("[page fetch failed]", url.hostname, e instanceof Error ? e.message : e);
  }
  return out;
}
