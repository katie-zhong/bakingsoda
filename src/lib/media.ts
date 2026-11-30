/**
 * Image storage. Why this exists: every picture we keep (link previews,
 * uploads, screen captures) goes through one door so the storage rules
 * from ADR-0006 hold everywhere:
 *   - shrink on the way in: max 1600px wide, WebP
 *   - store once: the file is named by a hash of its contents, so the
 *     same image saved by 500 people is one file
 *
 * Storage is Vercel Blob. Without BLOB_READ_WRITE_TOKEN (no store set
 * up yet), link previews fall back to the site's own image URL and
 * uploads are refused with a clear message.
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
    const existing = await head(pathname);
    return { url: existing.url, w: info.width, h: info.height };
  } catch {
    // not stored yet
  }
  const blob = await put(pathname, data, {
    access: "public",
    contentType: "image/webp",
    addRandomSuffix: false,
    allowOverwrite: true, // same name = same bytes, so a race is harmless
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return { url: blob.url, w: info.width, h: info.height };
}

/** Store any file as-is (pdfs and other non-images), named by hash. */
export async function storeFile(input: Buffer, name: string, contentType: string): Promise<string> {
  if (!storageReady()) throw new Error("file storage isn't set up yet");
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")).toLowerCase() : "";
  const pathname = `files/${createHash("sha256").update(input).digest("hex")}${ext}`;
  const blob = await put(pathname, input, { access: "public", contentType, addRandomSuffix: false, allowOverwrite: true });
  return blob.url;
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
