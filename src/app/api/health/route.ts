/**
 * GET /api/health — is this deployment wired to a database that has
 * our tables? Why this exists: Vercel and Neon each inject database
 * variables, and when they disagree the app fails in confusing ways.
 * Returns only a short fingerprint of the host (never the host or
 * credentials) so it is safe to leave public.
 */
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

const fingerprint = (url?: string) => {
  try {
    return url ? createHash("sha256").update(new URL(url).hostname).digest("hex").slice(0, 10) : null;
  } catch {
    return "unparseable";
  }
};

export async function GET() {
  let tables: string[] = [];
  let error: string | null = null;
  try {
    const res = await db.execute(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`,
    );
    tables = (res.rows as { table_name: string }[]).map((r) => r.table_name);
  } catch (e) {
    error = e instanceof Error ? e.message.slice(0, 120) : "query failed";
  }
  const ready = ["artifacts", "projects", "annotations"].every((t) => tables.includes(t));
  return Response.json(
    { ok: ready, db: fingerprint(process.env.DATABASE_URL), auth: fingerprint(process.env.NEON_AUTH_BASE_URL), tables, error },
    { status: ready ? 200 : 503 },
  );
}
