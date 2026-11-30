/**
 * Small per-stage controls: pull something already in your inspiration into
 * this stage, and take a card back out. Taking it out of a stage never
 * deletes it; it stays in your inspiration.
 */
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addToProject, removeFromProject } from "../../actions";

type Option = { id: string; label: string };

export function AddFromCounter({ projectId, stage, options }: { projectId: string; stage: string; options: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!options.length) return null;
  return (
    <select
      value=""
      disabled={pending}
      aria-label="add something from your inspiration"
      onChange={(e) => {
        const artifactId = e.target.value;
        if (!artifactId) return;
        start(async () => {
          await addToProject({ artifactId, projectId, stage });
          router.refresh();
        });
      }}
      className="mt-2 w-full rounded-full border border-dashed border-bor bg-transparent px-3 py-1.5 text-xs text-mut focus:outline-none"
    >
      <option value="">{pending ? "adding…" : "+ add from your inspiration"}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function RemoveFromStage({ projectId, stage, artifactId }: { projectId: string; stage: string; artifactId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      title="take out of this stage (stays in your inspiration)"
      onClick={() =>
        start(async () => {
          await removeFromProject({ projectId, stage, artifactId });
          router.refresh();
        })
      }
      className="rounded-full px-2 py-0.5 text-fnt hover:bg-paper hover:text-ink"
    >
      {pending ? "…" : "take out"}
    </button>
  );
}
