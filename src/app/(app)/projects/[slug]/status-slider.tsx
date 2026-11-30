/**
 * Project status as a slide select: collecting inspiration → in the oven
 * → ready to serve, left to right, with a thumb that slides to the
 * chosen stop. "orphaned" isn't a step on that path, so it sits off the
 * track as its own toggle; turning it off puts the project back on the
 * track at the start.
 */
"use client";

import { STATUS_DOT, STATUS_LABEL } from "@/components/display/labels";

type Status = keyof typeof STATUS_LABEL;
const TRACK: Status[] = ["fermenting", "in_the_oven", "fully_baked"];

export function StatusSlider({ value, onChange, disabled }: { value: Status; onChange: (s: Status) => void; disabled?: boolean }) {
  const at = TRACK.indexOf(value);
  const orphaned = value === "flat";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label="status"
        className={`relative grid grid-cols-3 rounded-full bg-paper p-1 text-xs sm:text-sm ${orphaned ? "opacity-50" : ""}`}
      >
        {at >= 0 && (
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-white shadow-card transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${at * 100}%)` }}
          />
        )}
        {TRACK.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            disabled={disabled}
            onClick={() => value !== s && onChange(s)}
            className={`relative flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 leading-tight transition-colors sm:gap-2 sm:whitespace-nowrap sm:px-3 ${
              value === s ? "font-medium text-ink" : "text-mut hover:text-ink"
            }`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_DOT[s] }} />
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={orphaned}
        disabled={disabled}
        onClick={() => onChange(orphaned ? "fermenting" : "flat")}
        className={`rounded-full px-3 py-1.5 text-xs sm:text-sm ${orphaned ? "bg-ink text-white" : "text-fnt hover:text-ink"}`}
      >
        {STATUS_LABEL.flat}
      </button>
    </div>
  );
}
