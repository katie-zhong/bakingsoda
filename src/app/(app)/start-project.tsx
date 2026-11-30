/**
 * The "start a project" button at the top of your inspiration. One
 * click opens a name field in place; enter (or "start") creates the
 * project and lands you on it. Same server action as the sidebar's
 * "+ new project" field, just easier to find.
 */
"use client";

import { useState } from "react";
import { createProject } from "./actions";

export function StartProject() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-card"
      >
        start a project
      </button>
    );
  }

  return (
    <form action={createProject} className="flex shrink-0 gap-2">
      <input
        name="name"
        required
        autoFocus
        placeholder="name it"
        aria-label="new project name"
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="w-48 rounded-full border border-ink bg-white px-4 py-2.5 text-sm text-ink placeholder:text-fnt focus:outline-none"
      />
      <button className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-card">start</button>
    </form>
  );
}
