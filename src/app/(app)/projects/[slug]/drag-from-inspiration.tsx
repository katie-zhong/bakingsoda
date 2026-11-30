/**
 * Drag from your inspiration into a project. The tray across the top of
 * the project page lists saved things that aren't in this project yet;
 * each stage column is a drop target. Dropping calls the same
 * addToProject action as the "+ add from your inspiration" menu, which
 * stays as the way in on touch screens (no drag there).
 *
 * The drag carries only our own data type, so the stage's capture bar —
 * which also listens for drops, to save files and links — ignores it.
 */
"use client";

/* eslint-disable @next/next/no-img-element -- same snapshots ArtifactCard shows */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addToProject } from "../../actions";

const TYPE = "application/x-bakingsoda-artifact";

export type TrayItem = { id: string; label: string; source: string | null; snapshotUrl: string | null };

export function InspirationTray({ items }: { items: TrayItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-label="your inspiration" className="mt-6">
      <div className="mb-2 flex items-baseline gap-2 px-1">
        <h2 className="text-sm font-semibold text-ink">your inspiration</h2>
        <span className="hidden text-xs text-fnt md:inline">drag into a stage</span>
      </div>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {items.map((a) => (
          <li
            key={a.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(TYPE, a.id);
              e.dataTransfer.effectAllowed = "copy";
            }}
            className="flex w-56 shrink-0 cursor-grab items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card active:cursor-grabbing"
          >
            {a.snapshotUrl ? (
              <img src={a.snapshotUrl} alt="" draggable={false} className="h-11 w-11 shrink-0 rounded-lg object-cover object-top" />
            ) : (
              <span className="h-11 w-11 shrink-0 rounded-lg bg-paper" />
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm text-ink">{a.label}</span>
              {a.source && <span className="block truncate text-xs text-fnt">{a.source}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StageDropZone({ projectId, stage, children }: { projectId: string; stage: string; children: React.ReactNode }) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [pending, start] = useTransition();
  const ours = (e: React.DragEvent) => e.dataTransfer.types.includes(TYPE);

  return (
    <div
      onDragOver={(e) => {
        if (!ours(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        const artifactId = e.dataTransfer.getData(TYPE);
        setOver(false);
        if (!artifactId) return;
        e.preventDefault();
        start(async () => {
          await addToProject({ artifactId, projectId, stage });
          router.refresh();
        });
      }}
      className={`-m-2 rounded-3xl p-2 transition ${over ? "bg-accent-soft ring-2 ring-accent" : ""} ${pending ? "opacity-70" : ""}`}
    >
      {children}
    </div>
  );
}
