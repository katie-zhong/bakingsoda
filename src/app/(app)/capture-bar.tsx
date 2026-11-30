/**
 * "paste anything": the one way things get in. Accepts a link, a pasted
 * or dropped image or file, a screen capture, or a written note. Used
 * on the counter (global: pasting anywhere on the page works) and once
 * per stage on a project page (scoped to that stage).
 */
"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { canCaptureScreen, captureScreenFrame, shrinkForUpload, useIsClient } from "@/lib/browser-media";
import { saveLink, saveNote, saveUpload, type ActionResult } from "./actions";

/** A server action can also throw (crash, network); turn that into a result. */
const safely = (p: Promise<ActionResult>): Promise<ActionResult> =>
  p.catch(() => ({ ok: false, error: "that didn't save. try again?" }));

type Props = {
  projectId?: string;
  stage?: "inspiration" | "process" | "output";
  /** Listen for paste and drop on the whole page, not just the bar. */
  global?: boolean;
  placeholder?: string;
};

const looksLikeUrl = (s: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s.trim());

export function CaptureBar({ projectId, stage, global, placeholder }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const screenOk = useIsClient() && canCaptureScreen();

  const done = useCallback(
    (r: ActionResult, ok: string) => {
      setBusy(null);
      if (r.ok) {
        setMessage({ text: ok });
        router.refresh();
      } else setMessage({ text: r.error, error: true });
    },
    [router],
  );

  const sendLink = useCallback(
    async (url: string) => {
      setBusy("reading the page…");
      setMessage(null);
      const r = await safely(saveLink({ url, projectId, stage }));
      if (r.ok && input.current) input.current.value = "";
      done(r, "saved.");
    },
    [projectId, stage, done],
  );

  const sendFile = useCallback(
    async (file: Blob, name: string, source: "upload" | "screen_capture" = "upload") => {
      setBusy(source === "screen_capture" ? "saving the capture…" : "uploading…");
      setMessage(null);
      const form = new FormData();
      const shrunk = await shrinkForUpload(file).catch(() => file);
      form.set("file", new File([shrunk], name, { type: shrunk.type || file.type }));
      form.set("source", source);
      if (projectId) form.set("projectId", projectId);
      if (stage) form.set("stage", stage);
      done(await safely(saveUpload(form)), "saved.");
    },
    [projectId, stage, done],
  );

  /** One handler for paste events, wherever they come from. */
  const onPaste = useCallback(
    (e: ClipboardEvent | React.ClipboardEvent) => {
      const dt = e.clipboardData;
      if (!dt) return;
      const file = [...dt.files][0];
      if (file) {
        e.preventDefault();
        void sendFile(file, file.name || "pasted image");
        return;
      }
      const text = dt.getData("text/plain");
      if (looksLikeUrl(text)) {
        e.preventDefault();
        void sendLink(text);
      }
    },
    [sendFile, sendLink],
  );

  const onDrop = useCallback(
    (e: DragEvent | React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const dt = e.dataTransfer;
      if (!dt) return;
      const file = [...dt.files][0];
      if (file) return void sendFile(file, file.name);
      const text = dt.getData("text/uri-list") || dt.getData("text/plain");
      if (looksLikeUrl(text)) void sendLink(text);
    },
    [sendFile, sendLink],
  );

  // On the counter, paste or drop anywhere that isn't a text field.
  useEffect(() => {
    if (!global) return;
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA"].includes(t.tagName));
    const paste = (e: ClipboardEvent) => !isField(e.target) && onPaste(e);
    const over = (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => !e.relatedTarget && setDragging(false);
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", onDrop);
    };
  }, [global, onPaste, onDrop]);

  async function capture() {
    try {
      setMessage(null);
      const frame = await captureScreenFrame();
      await sendFile(frame, "screen capture.webp", "screen_capture");
    } catch (e) {
      setBusy(null);
      if (e instanceof Error && e.name !== "NotAllowedError") setMessage({ text: e.message, error: true });
    }
  }

  return (
    <div
      onDragOver={
        global
          ? undefined
          : (e) => {
              e.preventDefault();
              setDragging(true);
            }
      }
      onDragLeave={global ? undefined : () => setDragging(false)}
      onDrop={global ? undefined : onDrop}
      className={`rounded-2xl border bg-white p-2 transition ${
        dragging ? "border-accent ring-4 ring-accent-soft" : "border-bor"
      }`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = input.current?.value ?? "";
          if (v.trim()) void sendLink(v);
        }}
        className="flex items-center gap-2"
      >
        <input
          ref={input}
          onPaste={onPaste}
          disabled={!!busy}
          placeholder={placeholder ?? "paste anything — a link, an image, a pdf"}
          aria-label="paste a link"
          className="min-w-0 flex-1 rounded-full bg-transparent px-3 py-2 text-sm text-ink placeholder:text-fnt focus:outline-none"
        />
        {busy ? (
          <span className="shrink-0 px-3 text-xs text-mut">{busy}</span>
        ) : (
          <button type="submit" className="shrink-0 rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white">
            save
          </button>
        )}
      </form>

      <div className="mt-1 flex flex-wrap items-center gap-1 px-1 text-xs">
        <button type="button" onClick={() => fileInput.current?.click()} className="rounded-full px-2.5 py-1 text-mut hover:bg-paper hover:text-ink">
          upload a file
        </button>
        {screenOk && (
          <button type="button" onClick={capture} className="rounded-full px-2.5 py-1 text-mut hover:bg-paper hover:text-ink">
            capture what i see
          </button>
        )}
        <button
          type="button"
          onClick={() => setNoteOpen((o) => !o)}
          className="rounded-full px-2.5 py-1 text-mut hover:bg-paper hover:text-ink"
        >
          {noteOpen ? "close note" : "write a note"}
        </button>
        {message && (
          <span role={message.error ? "alert" : "status"} className={`ml-auto px-2 ${message.error ? "text-accent" : "text-mut"}`}>
            {message.text}
          </span>
        )}
        <input
          ref={fileInput}
          type="file"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void sendFile(f, f.name);
            e.target.value = "";
          }}
        />
      </div>

      {noteOpen && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const text = String(new FormData(form).get("text") ?? "");
            setBusy("saving…");
            const r = await safely(saveNote({ text, projectId, stage }));
            if (r.ok) {
              form.reset();
              setNoteOpen(false);
            }
            done(r, "saved.");
          }}
          className="mt-2 px-1 pb-1"
        >
          <textarea
            name="text"
            rows={3}
            required
            autoFocus
            placeholder={stage === "process" ? "what happened? what did you try?" : "a thought worth keeping…"}
            className="w-full resize-y rounded-xl border border-bor bg-paper/50 px-3 py-2 text-sm text-ink placeholder:text-fnt focus:border-ink focus:outline-none"
          />
          <div className="mt-1.5 flex justify-end">
            <button type="submit" className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white">
              save note
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
