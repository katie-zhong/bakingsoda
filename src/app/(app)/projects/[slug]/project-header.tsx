/**
 * The editable top of a project: name, description, status, who can see
 * it, the share link, tags. Every control saves as soon as it changes;
 * there's no save button to forget.
 */
"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useIsClient } from "@/lib/browser-media";
import { STATUS_LABEL, VISIBILITY_HINT, VISIBILITY_LABEL } from "@/components/display/labels";
import { StatusSlider } from "./status-slider";
import { addTag, deleteProject, removeTag, rotateShareLink, updateProject } from "../../actions";

type P = {
  id: string;
  name: string;
  description: string | null;
  status: keyof typeof STATUS_LABEL;
  visibility: keyof typeof VISIBILITY_LABEL;
  shareToken: string;
  tags: string[];
};

export function ProjectHeader({ project: p }: { project: P }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Local so the slider moves on click; the server copy catches up on refresh.
  const [status, setStatus] = useState(p.status);
  const origin = useIsClient() ? window.location.origin : "";
  const shareUrl = `${origin}/s/${p.shareToken}`;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error ?? "that didn't save.");
      router.refresh();
    });

  return (
    <header className="rounded-2xl bg-white p-5 shadow-card md:p-6">
      <div className="flex flex-wrap items-start gap-3">
        <input
          defaultValue={p.name}
          aria-label="project name"
          onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && run(() => updateProject(p.id, { name: e.target.value }))}
          className="min-w-0 flex-1 rounded-lg bg-transparent font-display text-3xl font-bold text-ink focus:bg-paper focus:outline-none"
        />
      </div>

      <textarea
        defaultValue={p.description ?? ""}
        rows={1}
        placeholder="what is it? one line is plenty."
        aria-label="description"
        onBlur={(e) => e.target.value !== (p.description ?? "") && run(() => updateProject(p.id, { description: e.target.value || null }))}
        className="mt-2 w-full resize-none rounded-lg bg-transparent text-sm text-mut placeholder:text-fnt focus:bg-paper focus:outline-none"
      />

      <div className="mt-4">
        <StatusSlider
          value={status}
          onChange={(next) => {
            setStatus(next);
            run(() => updateProject(p.id, { status: next }));
          }}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2 rounded-full border border-bor bg-white py-1.5 pl-3.5 pr-2 text-ink">
          <span className="text-fnt">visibility</span>
          <select
            value={p.visibility}
            aria-label="visibility"
            onChange={(e) => run(() => updateProject(p.id, { visibility: e.target.value as P["visibility"] }))}
            className="bg-transparent font-medium focus:outline-none"
          >
            {(Object.keys(VISIBILITY_LABEL) as P["visibility"][]).map((v) => (
              <option key={v} value={v}>
                {VISIBILITY_LABEL[v]} — {VISIBILITY_HINT[v]}
              </option>
            ))}
          </select>
        </label>

        {p.visibility !== "private" && (
          <>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="rounded-full bg-accent px-3.5 py-1.5 font-semibold text-white"
            >
              {copied ? "copied" : "copy share link"}
            </button>
            <a href={`/s/${p.shareToken}`} target="_blank" className="rounded-full px-3 py-1.5 text-mut hover:text-ink">
              view as a visitor ↗
            </a>
            <button
              type="button"
              onClick={() => confirm("make a new link? the old one stops working.") && run(() => rotateShareLink(p.id))}
              className="rounded-full px-3 py-1.5 text-mut hover:text-ink"
            >
              new link
            </button>
          </>
        )}

        <span className="mx-1 hidden h-5 w-px bg-bor sm:block" />

        {p.tags.map((t) => (
          <button
            key={t}
            type="button"
            title="remove tag"
            onClick={() => run(() => removeTag(p.id, t))}
            className="rounded-full bg-paper px-3 py-1 text-mut hover:text-ink"
          >
            #{t} ×
          </button>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const name = String(new FormData(f).get("tag") ?? "");
            f.reset();
            if (name.trim()) run(() => addTag(p.id, name));
          }}
        >
          <input
            name="tag"
            placeholder="+ tag"
            aria-label="add a tag"
            className="w-24 rounded-full border border-transparent bg-transparent px-3 py-1 text-mut placeholder:text-fnt hover:border-bor focus:border-ink focus:outline-none"
          />
        </form>

        <button
          type="button"
          onClick={() => confirm(`delete "${p.name}"? what you saved stays in your inspiration.`) && start(() => deleteProject(p.id))}
          className="ml-auto rounded-full px-3 py-1.5 text-xs text-fnt hover:text-accent"
        >
          delete project
        </button>
      </div>
      {(error || pending) && <p className={`mt-2 text-xs ${error ? "text-accent" : "text-fnt"}`}>{error ?? "saving…"}</p>}
    </header>
  );
}
