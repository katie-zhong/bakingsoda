/**
 * Browser-side image helpers for capture. Why this exists: uploads must
 * stay under Vercel's 4.5 MB request cap, so images are shrunk before
 * they leave the browser, and "capture what i see" needs the browser's
 * screen-sharing API. Browser only — never import on the server.
 */
import { useSyncExternalStore } from "react";

/** Shrink an image file to ≤2000px wide WebP. Non-images pass through. */
export async function shrinkForUpload(file: Blob, maxW = 2000): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxW / bitmap.width);
  if (scale === 1 && file.size < 2_500_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b ?? file), "image/webp", 0.9));
}

export const canCaptureScreen = () =>
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);

/**
 * "capture what i see": the user picks a tab or window, we take one
 * frame and stop sharing straight away. Desktop browsers only.
 */
export async function captureScreenFrame(): Promise<Blob> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  try {
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    // give the first real frame a moment to arrive
    await new Promise((r) => setTimeout(r, 350));
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) throw new Error("couldn't grab that frame.");
    return shrinkForUpload(new File([blob], "capture.png", { type: "image/png" }));
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

/**
 * True only in the browser, after hydration — without the
 * setState-in-effect dance. Use it to show browser-only controls.
 */
const noop = () => () => {};
export const useIsClient = () => useSyncExternalStore(noop, () => true, () => false);
