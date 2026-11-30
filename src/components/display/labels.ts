/**
 * Product copy for enum values, shared by the app and the share page.
 * The status vocabulary is fixed by CLAUDE.md. Database values keep
 * their original names (fermenting, fully_baked…); only the words change.
 */
export const STATUS_LABEL = {
  fermenting: "collecting inspiration",
  in_the_oven: "in the oven",
  fully_baked: "ready to serve",
  flat: "orphaned",
} as const;

/** Status dots are data-colored, like the mockups; chrome stays neutral. */
export const STATUS_DOT = {
  fermenting: "#f5a623",
  in_the_oven: "#2aa19a",
  fully_baked: "#84cc16",
  flat: "#93939c",
} as const;

export const STAGE_LABEL = {
  inspiration: "inspiration",
  process: "process",
  output: "out in the world",
} as const;

export const STAGE_HINT = {
  inspiration: "what fed it",
  process: "how it got made",
  output: "what shipped",
} as const;

/** Short names, in menu order. */
export const VISIBILITY_LABEL = {
  private: "private",
  public: "public",
  unlisted: "unlisted",
} as const;

/** What each one means, shown next to the name in the menu. */
export const VISIBILITY_HINT = {
  private: "just you",
  public: "shows on your profile",
  unlisted: "anyone with the link",
} as const;

export const STICKY_COLORS = ["#fff4b8", "#ffe6dc", "#dff3ee", "#e8e4ff"] as const;
export const INK_COLORS = ["#181819", "#ff4d0f", "#2aa19a", "#5b6cff"] as const;

/** "3d", "2w", "just now" — relative time for card corners. */
export function ago(date: Date | string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  if (s < 2_592_000) return `${Math.floor(s / 604800)}w`;
  return new Date(date).toLocaleDateString("en", { month: "short", day: "numeric" }).toLowerCase();
}
