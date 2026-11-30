/**
 * The editable top of a project: name, description, status, who can see
 * it, the share link, tags. Every control saves as soon as it changes;
 * there's no save button to forget.
 */
"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useIsClient } from "@/lib/browser-media";
import { STATUS_DOT, STATUS_LABEL, VISIBILITY_LABEL } from "@/components/display/labels";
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
        <label className="flex items-center gap-2 rounded-full border border-bor px-3 py-1.5 text-sm text-ink">
          <span className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[p.status] }} />
          <select
            value={p.status}
            aria-label="status"
            onChange={(e) => run(() => updateProject(p.id, { status: e.target.value as P["status"] }))}
            className="bg-transparent focus:outline-none"
          >
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <textarea
        defaultValue={p.description ?? ""}
        rows={1}
        placeholder="what is it? one line is plenty."
        aria-label="description"
        onBlur={(e) => e.target.value !== (p.description ?? "") && run(() => updateProject(p.id, { description: e.target.value || null }))}
        className="mt-2 w-full resize-none rounded-lg bg-transparent text-sm text-mut placeholder:text-fnt focus:bg-paper focus:outline-none"
      />

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <select
          value={p.visibility}
          aria-label="who can see this"
          onChange={(e) => run(() => updateProject(p.id, { visibility: e.target.value as P["visibility"] }))}
          className="rounded-full border border-bor bg-white px-3 py-1.5 text-ink focus:outline-none"
        >
          {Object.entries(VISIBILITY_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>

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
          onClick={() => confirm(`delete "${p.name}"? what you saved stays on your counter.`) && start(() => deleteProject(p.id))}
          className="ml-auto rounded-full px-3 py-1.5 text-xs text-fnt hover:text-accent"
        >
          delete project
        </button>
      </div>
      {(error || pending) && <p className={`mt-2 text-xs ${error ? "text-accent" : "text-fnt"}`}>{error ?? "saving…"}</p>}
    </header>
  );
}
