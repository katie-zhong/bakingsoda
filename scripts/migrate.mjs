/**
 * Apply the SQL migrations in ./drizzle to the branch in .env.local
 * (or whatever DATABASE_URL is set). Why not `drizzle-kit migrate`:
 * it connects over a websocket, which some networks (CI, sandboxes)
 * block. This uses Neon's HTTP driver, the same one the app uses.
 *
 *   npm run db:migrate
 */
import { existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

await migrate(drizzle(neon(url)), { migrationsFolder: "./drizzle" });
console.log(`migrated ${process.env.NEON_BRANCH ?? "database"}`);
