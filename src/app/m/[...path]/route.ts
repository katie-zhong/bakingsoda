/**
 * GET /m/<folder>/<hash>.<ext> — serves files from the private Blob
 * store (ADR-0007). Why this exists: uploads and screen captures can
 * show someone's private screen, so the store is private and every
 * read comes through here, the single place a "may this viewer see
 * it?" check can go.
 *
 * Today the check is the name itself: a sha256 of the contents, so a
 * URL can't be guessed, only shared. Names are content hashes, so the
 * bytes never change and the response is cached for a year at Vercel's
 * edge — after the first view, reads don't reach this function.
 */
import { get } from "@vercel/blob";
import { MEDIA_PATH } from "@/lib/media";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const pathname = (await params).path.join("/");
  if (!MEDIA_PATH.test(pathname)) return new Response("not found", { status: 404 });

  const res = await get(pathname, { access: "private" }).catch(() => null);
  if (!res || res.statusCode !== 200) return new Response("not found", { status: 404 });

  return new Response(res.stream, {
    headers: {
      "content-type": res.blob.contentType ?? "application/octet-stream",
      "cache-control": "public, max-age=31536000, immutable",
      // files are user content: never let one run as a page on our domain
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      ...(pathname.startsWith("files/") ? { "content-disposition": "inline" } : {}),
    },
  });
}
