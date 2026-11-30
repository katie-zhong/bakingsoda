/**
 * Server-side auth. Why this exists: sign-up and sessions are handled by
 * Neon Auth (managed Better Auth), so users live in the `neon_auth`
 * schema of our own database and our tables can reference them
 * directly. This file is the one place the server talks to it: route
 * handlers call `auth.getSession()`, proxy.ts calls `auth.middleware()`,
 * and /api/auth forwards to `auth.handler()`.
 *
 * Server only. Never import this from a client component.
 */
import { createNeonAuth } from "@neon/auth/next/server";

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
