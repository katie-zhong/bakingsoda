/**
 * Put this artifact into a project stage, or delete it everywhere.
 * Adding inside a project always asks for a stage (the rule from the
 * plan: anything in a project has a stage).
 */
"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { STAGE_LABEL } from "@/components/display/labels";
import { addToProject, deleteArtifact } from "../../actions";

export function ArtifactActions({
  artifactId,
  projects,
  defaultProjectId,
}: {
  artifactId: string;
  projects: { id: string; name: string }[];
  defaultProjectId?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {projects.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            start(async () => {
              const r = await addToProject({
                artifactId,
                projectId: String(f.get("project")),
                stage: String(f.get("stage")),
              });
              setMsg(r.ok ? "added." : r.error);
              router.refresh();
            });
          }}
          className="flex items-center gap-1.5 rounded-full border border-bor bg-white p-1"
        >
          <select name="project" defaultValue={defaultProjectId ?? projects[0].id} aria-label="project" className="max-w-36 bg-transparent px-2 text-ink focus:outline-none">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select name="stage" defaultValue="inspiration" aria-label="stage" className="bg-transparent px-1 text-ink focus:outline-none">
            {Object.entries(STAGE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button disabled={pending} className="rounded-full bg-ink px-3 py-1 font-medium text-white disabled:opacity-50">
            add
          </button>
        </form>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          confirm("delete this everywhere? it leaves every project and its notes go too.") &&
          start(async () => {
            const r = await deleteArtifact(artifactId);
            if (r.ok) router.replace("/board");
            else setMsg(r.error);
          })
        }
        className="rounded-full px-3 py-1.5 text-xs text-fnt hover:text-accent"
      >
        delete
      </button>
      {msg && <span className="text-xs text-mut">{msg}</span>}
    </div>
  );
}
