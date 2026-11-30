/**
 * The annotation editor: pen, stickies, comment pins over a snapshot
 * (or over a text card when there's no picture). Each mark saves the
 * moment it's made, one row per stroke, so undo and delete work on a
 * single mark. Drawing uses the shared AnnotationLayer, so what you see
 * here is exactly what the share page shows.
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AnnotationLayer, VIEW_W, inkPath, type AnnotationRow } from "@/components/display/annotation-layer";
import { INK_COLORS, STICKY_COLORS } from "@/components/display/labels";
import { addAnnotation, deleteAnnotation } from "../../actions";

type Tool = "look" | "pen" | "sticky" | "comment";
type Draft = { kind: "sticky" | "comment"; x: number; y: number } | null;

export function AnnotationCanvas({
  artifactId,
  projectId,
  aspect,
  initial,
  children,
}: {
  artifactId: string;
  projectId: string | null;
  /** height ÷ width of the surface */
  aspect: number;
  initial: (AnnotationRow & { projectId: string | null })[];
  /** the surface: the snapshot image or a text card */
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Optimistic copy of the rows; resets whenever the server sends fresh ones.
  const [rows, setRows] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setRows(initial);
  }
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState<string>(INK_COLORS[1]);
  const [size, setSize] = useState(6);
  const [sticky, setSticky] = useState<string>(STICKY_COLORS[0]);
  const [scoped, setScoped] = useState(Boolean(projectId));
  const [stroke, setStroke] = useState<[number, number, number][] | null>(null);
  const [draft, setDraft] = useState<Draft>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mine, setMine] = useState<string[]>([]); // ids made this visit, for undo
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const surface = useRef<HTMLDivElement>(null);

  const pos = (e: React.PointerEvent) => {
    const r = surface.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)] as const;
  };

  function save(annotation: { kind: AnnotationRow["kind"]; body?: string; data: unknown }) {
    const tempId = `tmp-${Math.random().toString(36).slice(2)}`;
    const row = { id: tempId, kind: annotation.kind, body: annotation.body ?? null, data: annotation.data, projectId: scoped ? projectId : null };
    setRows((r) => [...r, row]);
    start(async () => {
      const res = await addAnnotation({ artifactId, projectId: scoped ? projectId : null, annotation });
      if (res.ok && res.id) {
        setRows((r) => r.map((x) => (x.id === tempId ? { ...x, id: res.id! } : x)));
        setMine((m) => [...m, res.id!]);
        setError(null);
        router.refresh();
      } else {
        setRows((r) => r.filter((x) => x.id !== tempId));
        setError(res.ok ? "that didn't save." : res.error);
      }
    });
  }

  function remove(id: string) {
    setRows((r) => r.filter((x) => x.id !== id));
    setSelected(null);
    setMine((m) => m.filter((x) => x !== id));
    start(async () => {
      await deleteAnnotation(id);
      router.refresh();
    });
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      if ((e.key === "Backspace" || e.key === "Delete") && selected) remove(selected);
      if (e.key === "z" && (e.metaKey || e.ctrlKey) && mine.length) remove(mine[mine.length - 1]);
      if (e.key === "Escape") {
        setDraft(null);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const tools: [Tool, string][] = [
    ["look", "look"],
    ["pen", "pen"],
    ["sticky", "sticky"],
    ["comment", "comment"],
  ];

  return (
    <div>
      <div className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-1.5 rounded-full bg-white/90 p-1.5 text-sm shadow-card backdrop-blur">
        {tools.map(([t, label]) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTool(t);
              setDraft(null);
            }}
            aria-pressed={tool === t}
            className={`rounded-full px-3.5 py-1.5 ${tool === t ? "bg-ink text-white" : "text-ink hover:bg-paper"}`}
          >
            {label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-bor" />
        {tool === "pen" &&
          INK_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`ink ${c}`}
              onClick={() => setColor(c)}
              className={`h-6 w-6 rounded-full ${color === c ? "ring-2 ring-ink ring-offset-2" : ""}`}
              style={{ background: c }}
            />
          ))}
        {tool === "pen" && (
          <input
            type="range"
            min={2}
            max={18}
            value={size}
            onChange={(e) => setSize(+e.target.value)}
            aria-label="pen size"
            className="ml-1 w-20 accent-ink"
          />
        )}
        {tool === "sticky" &&
          STICKY_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`sticky ${c}`}
              onClick={() => setSticky(c)}
              className={`h-6 w-6 rounded-md border border-bor ${sticky === c ? "ring-2 ring-ink ring-offset-2" : ""}`}
              style={{ background: c }}
            />
          ))}
        <div className="ml-auto flex items-center gap-1.5">
          {selected && (
            <button type="button" onClick={() => remove(selected)} className="rounded-full px-3 py-1.5 text-accent hover:bg-accent-soft">
              delete
            </button>
          )}
          <button
            type="button"
            disabled={!mine.length}
            onClick={() => remove(mine[mine.length - 1])}
            className="rounded-full px-3 py-1.5 text-mut enabled:hover:bg-paper enabled:hover:text-ink disabled:opacity-40"
          >
            undo
          </button>
        </div>
      </div>

      {projectId && (
        <p className="mb-3 text-xs text-mut">
          new notes show{" "}
          <button type="button" onClick={() => setScoped(true)} className={scoped ? "font-semibold text-ink underline" : "hover:text-ink"}>
            only in this project
          </button>{" "}
          ·{" "}
          <button type="button" onClick={() => setScoped(false)} className={!scoped ? "font-semibold text-ink underline" : "hover:text-ink"}>
            everywhere this is saved
          </button>
          <span className="text-fnt"> — only project notes appear on the share page</span>
        </p>
      )}

      <div
        ref={surface}
        className={`relative select-none overflow-hidden rounded-2xl bg-white shadow-card ${tool === "look" ? "" : "cursor-crosshair"} touch-none`}
        style={{ aspectRatio: `1 / ${aspect}` }}
        onPointerDown={(e) => {
          if (tool === "look") return;
          if ((e.target as HTMLElement).closest("[data-draft]")) return;
          const [x, y] = pos(e);
          if (tool === "pen") {
            e.currentTarget.setPointerCapture(e.pointerId);
            setStroke([[x, y, e.pressure || 0.5]]);
          } else {
            setDraft({ kind: tool, x, y });
          }
        }}
        onPointerMove={(e) => {
          if (!stroke) return;
          const [x, y] = pos(e);
          setStroke((s) => (s ? [...s, [x, y, e.pressure || 0.5]] : s));
        }}
        onPointerUp={() => {
          if (!stroke) return;
          const pts = stroke.map(([x, y, p]) => [+x.toFixed(4), +y.toFixed(4), +p.toFixed(2)] as [number, number, number]);
          setStroke(null);
          if (pts.length > 1) save({ kind: "ink", data: { points: pts, color, size } });
        }}
      >
        <div className="pointer-events-none absolute inset-0">{children}</div>
        <AnnotationLayer
          annotations={rows}
          aspect={aspect}
          selectedId={selected}
          onSelect={tool === "look" ? (id) => setSelected((s) => (s === id ? null : id)) : undefined}
        />
        {stroke && (
          <svg viewBox={`0 0 ${VIEW_W} ${VIEW_W * aspect}`} className="pointer-events-none absolute inset-0 h-full w-full">
            <path d={inkPath(stroke, size, aspect)} fill={color} />
          </svg>
        )}
        {draft && (
          <form
            data-draft
            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
            className="absolute z-10 w-56 -translate-x-1/2 rounded-xl bg-white p-2 shadow-card ring-1 ring-bor"
            onSubmit={(e) => {
              e.preventDefault();
              const body = String(new FormData(e.currentTarget).get("body") ?? "").trim();
              if (body) {
                save(
                  draft.kind === "sticky"
                    ? { kind: "sticky", body, data: { x: draft.x, y: draft.y, color: sticky } }
                    : { kind: "comment", body, data: { x: draft.x, y: draft.y } },
                );
              }
              setDraft(null);
            }}
          >
            <textarea
              name="body"
              autoFocus
              rows={3}
              placeholder={draft.kind === "sticky" ? "stick a thought here" : "what's worth noticing?"}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              className="w-full resize-none rounded-lg p-1.5 text-sm text-ink placeholder:text-fnt focus:outline-none"
              style={draft.kind === "sticky" ? { background: sticky } : undefined}
            />
            <div className="flex justify-end gap-1 text-xs">
              <button type="button" onClick={() => setDraft(null)} className="rounded-full px-2.5 py-1 text-mut">
                cancel
              </button>
              <button type="submit" className="rounded-full bg-ink px-3 py-1 font-medium text-white">
                {draft.kind === "sticky" ? "stick" : "comment"}
              </button>
            </div>
          </form>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-accent">{error}</p>}
      <p className="mt-2 text-xs text-fnt">
        {tool === "look" ? "click a mark to select it, then delete." : tool === "pen" ? "draw on it." : "click where the note goes."} ⌘Z undoes your last mark.
      </p>
    </div>
  );
}
