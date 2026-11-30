/**
 * Image storage. Why this exists: every picture we keep (link previews,
 * uploads, screen captures) goes through one door so the storage rules
 * from ADR-0006 hold everywhere:
 *   - shrink on the way in: max 1600px wide, WebP
 *   - store once: the file is named by a hash of its contents, so the
 *     same image saved by 500 people is one file
 *
 * Storage is a PRIVATE Vercel Blob store (ADR-0007): files are never
 * reachable on Blob's own domain. We hand out our own URLs instead —
 * /m/<folder>/<hash>.<ext> — served by src/app/m/[...path]/route.ts,
 * which is the one place a viewer check can go later.
 *
 * Without BLOB_READ_WRITE_TOKEN, link previews fall back to the site's
 * own image URL and uploads are refused with a clear message.
 */
import { createHash } from "node:crypto";
import { head, put } from "@vercel/blob";
import { safeFetch } from "./url";

/**
 * sharp is a native module; load it only when an image is actually
 * processed, so a broken install fails one save instead of every page
 * that imports the server actions.
 */
const loadSharp = async () => (await import("sharp")).default;

const MAX_WIDTH = 1600;
const MAX_BYTES = 8 * 1024 * 1024;

export type StoredImage = { url: string; w: number; h: number };

export const storageReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/** Our URL for a stored file. Relative, so it works on every domain. */
export const mediaUrl = (pathname: string) => `/m/${pathname}`;

/** What the /m route accepts: a known folder and a content hash, nothing else. */
export const MEDIA_PATH = /^(previews|uploads|files)\/[0-9a-f]{64}(\.[a-z0-9]{1,8})?$/;

/** Resize + convert, then upload under a content hash (skip if present). */
export async function storeImage(input: Buffer, folder: "previews" | "uploads"): Promise<StoredImage> {
  if (!storageReady()) throw new Error("image storage isn't set up yet");
  const sharp = await loadSharp();
  const { data, info } = await sharp(input, { failOn: "none" })
    .rotate() // respect phone camera orientation
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const pathname = `${folder}/${createHash("sha256").update(data).digest("hex")}.webp`;
  try {
    await head(pathname);
    return { url: mediaUrl(pathname), w: info.width, h: info.height }; // already stored
  } catch {
    // not stored yet
  }
  await put(pathname, data, {
    access: "private",
    contentType: "image/webp",
    addRandomSuffix: false,
    allowOverwrite: true, // same name = same bytes, so a race is harmless
  });
  return { url: mediaUrl(pathname), w: info.width, h: info.height };
}

/** Store any file as-is (pdfs and other non-images), named by hash. */
export async function storeFile(input: Buffer, name: string, contentType: string): Promise<string> {
  if (!storageReady()) throw new Error("file storage isn't set up yet");
  const raw = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  const ext = /^[a-z0-9]{1,8}$/.test(raw) ? `.${raw}` : "";
  const pathname = `files/${createHash("sha256").update(input).digest("hex")}${ext}`;
  await put(pathname, input, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
  return mediaUrl(pathname);
}

/** Download a remote image (a page's preview image) with size and time limits. */
export async function fetchImage(src: string): Promise<Buffer | null> {
  try {
    const res = await safeFetch(src, { signal: AbortSignal.timeout(6000) });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) {
      console.warn("[preview image skipped]", src, res.status, res.headers.get("content-type"));
      return null;
    }
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > MAX_BYTES ? null : buf;
  } catch (e) {
    console.warn("[preview image fetch failed]", src, e instanceof Error ? e.message : e);
    return null;
  }
}

/** Width and height of a remote image without storing it (fallback path). */
export async function measure(buf: Buffer): Promise<{ w: number; h: number } | null> {
  try {
    const sharp = await loadSharp();
    const m = await sharp(buf).metadata();
    return m.width && m.height ? { w: m.width, h: m.height } : null;
  } catch {
    return null;
  }
}
