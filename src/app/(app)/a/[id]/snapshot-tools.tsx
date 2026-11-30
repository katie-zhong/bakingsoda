/**
 * For artifacts without a picture (sites that block previews, like X or
 * Instagram): give it one — capture the screen, or paste/upload an
 * image. The picture becomes the surface you annotate.
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { canCaptureScreen, captureScreenFrame, shrinkForUpload, useIsClient } from "@/lib/browser-media";
import { saveUpload } from "../../actions";

export function SnapshotTools({ artifactId, hasSnapshot }: { artifactId: string; hasSnapshot: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const screenOk = useIsClient() && canCaptureScreen();

  async function attach(file: Blob, source: "upload" | "screen_capture") {
    setBusy(true);
    setError(null);
    const form = new FormData();
    const shrunk = await shrinkForUpload(file);
    form.set("file", new File([shrunk], "snapshot", { type: shrunk.type || "image/png" }));
    form.set("source", source);
    form.set("artifactId", artifactId);
    const r = await saveUpload(form);
    setBusy(false);
    if (r.ok) router.refresh();
    else setError(r.error);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-mut">{hasSnapshot ? "replace the picture:" : "no picture from this site."}</span>
      {screenOk && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            try {
              await attach(await captureScreenFrame(), "screen_capture");
            } catch (e) {
              setBusy(false);
              if (e instanceof Error && e.name !== "NotAllowedError") setError(e.message);
            }
          }}
          className="rounded-full bg-ink px-3 py-1.5 font-medium text-white disabled:opacity-50"
        >
          capture what i see
        </button>
      )}
      <label className="cursor-pointer rounded-full border border-bor bg-white px-3 py-1.5 text-ink hover:border-ink">
        upload an image
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void attach(f, "upload");
            e.target.value = "";
          }}
        />
      </label>
      {busy && <span className="text-mut">saving…</span>}
      {error && <span role="alert" className="text-accent">{error}</span>}
    </div>
  );
}
