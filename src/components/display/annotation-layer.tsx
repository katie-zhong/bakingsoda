/**
 * Draws annotations over a snapshot: ink, stickies, comment pins.
 * Why it's shared: the editor and the public share page must show notes
 * in exactly the same place. It is display-only — it receives rows as
 * props and never fetches — which is the line CLAUDE.md draws for
 * components the public surfaces may share with the private app.
 *
 * Coordinates are 0–1 fractions of the snapshot (ADR-0006), so this
 * lines up at any width.
 */
import getStroke from "perfect-freehand";

export type AnnotationRow = {
  id: string;
  kind: "ink" | "sticky" | "comment";
  body: string | null;
  data: unknown;
};

type Ink = { points: [number, number, number][]; color: string; size: number };
type Pin = { x: number; y: number; color?: string };

/** Viewbox is 1000 wide; height follows the snapshot's aspect ratio. */
export const VIEW_W = 1000;

/** perfect-freehand outline → SVG path (quadratic smoothing). */
export function inkPath(points: [number, number, number][], size: number, aspect: number): string {
  const pts = points.map(([x, y, p]) => [x * VIEW_W, y * VIEW_W * aspect, p]);
  const outline = getStroke(pts, { size, thinning: 0.55, smoothing: 0.6, streamline: 0.45, simulatePressure: pts.every((p) => p[2] === 0.5) });
  if (!outline.length) return "";
  const d = outline.reduce<(string | number)[]>(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...outline[0], "Q"],
  );
  return d.join(" ") + " Z";
}

export function AnnotationLayer({
  annotations,
  aspect,
  onSelect,
  selectedId,
}: {
  annotations: AnnotationRow[];
  /** snapshot height ÷ width */
  aspect: number;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}) {
  const inks = annotations.filter((a) => a.kind === "ink");
  const pins = annotations.filter((a) => a.kind !== "ink");
  const commentNo = new Map(annotations.filter((a) => a.kind === "comment").map((a, i) => [a.id, i + 1]));
  return (
    <>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_W * aspect}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden
      >
        {inks.map((a) => {
          const d = a.data as Ink;
          return (
            <path
              key={a.id}
              d={inkPath(d.points, d.size, aspect)}
              fill={d.color}
              opacity={selectedId && selectedId !== a.id ? 0.35 : 1}
              className={onSelect ? "pointer-events-auto cursor-pointer" : undefined}
              onClick={onSelect ? () => onSelect(a.id) : undefined}
            />
          );
        })}
      </svg>
      {/* stickies are sized in container-width units so they cover the same
          part of the picture in the editor and on a small share card */}
      <div className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      {pins.map((a) => {
        const d = a.data as Pin;
        const style = { left: `${d.x * 100}%`, top: `${d.y * 100}%` };
        const selected = selectedId === a.id;
        if (a.kind === "sticky") {
          return (
            <div
              key={a.id}
              style={{ ...style, background: d.color ?? "#fff4b8" }}
              onClick={onSelect ? () => onSelect(a.id) : undefined}
              className={`pointer-events-auto absolute w-[17cqw] min-w-16 -translate-x-1/2 -translate-y-1/2 whitespace-pre-wrap rounded-[0.6cqw] p-[1.1cqw] text-[max(9px,1.15cqw)] leading-snug text-ink shadow-card ${
                selected ? "ring-2 ring-ink" : ""
              } ${onSelect ? "cursor-pointer" : ""}`}
            >
              {a.body}
            </div>
          );
        }
        return (
          <div key={a.id} style={style} className="group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2">
            <button
              type="button"
              onClick={onSelect ? () => onSelect(a.id) : undefined}
              className={`grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-semibold text-white shadow-card ${
                selected ? "ring-2 ring-accent" : ""
              }`}
              aria-label={`comment ${commentNo.get(a.id)}`}
            >
              {commentNo.get(a.id)}
            </button>
            <div className="pointer-events-none absolute left-9 top-0 z-10 hidden w-56 whitespace-pre-wrap rounded-xl bg-white p-3 text-[13px] text-ink shadow-card group-hover:block group-focus-within:block">
              {a.body}
            </div>
          </div>
        );
      })}
      </div>
    </>
  );
}

/** Comments as a numbered list, for under the canvas (readable on phones). */
export function CommentList({ annotations }: { annotations: AnnotationRow[] }) {
  const comments = annotations.filter((a) => a.kind === "comment");
  if (!comments.length) return null;
  return (
    <ol className="mt-4 space-y-2 text-sm text-ink">
      {comments.map((c, i) => (
        <li key={c.id} className="flex gap-3">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">
            {i + 1}
          </span>
          <span className="whitespace-pre-wrap">{c.body}</span>
        </li>
      ))}
    </ol>
  );
}
