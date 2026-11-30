import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// drizzle-kit doesn't read .env.local the way Next does.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle", // generated SQL migrations — committed, reviewable
  dialect: "postgresql",
  // Migrations need a direct connection, not the pooler.
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! },
  // neon_auth belongs to Neon Auth; we reference it but never migrate it.
  schemaFilter: ["public"],
});
