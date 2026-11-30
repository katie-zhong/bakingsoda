/**
 * Route protection (Next 16 calls this file "proxy"; it used to be
 * middleware). Why this exists: private by default. Every page needs a
 * signed-in user unless it is listed below. The sign-in and sign-up
 * pages and /api/auth are public automatically.
 *
 * Public on purpose:
 *   /        landing
 *   /demo    the clickable prototype, no account needed
 *   /u       public profiles
 *   /embed   the iframe target for portfolio embeds
 *   /s       unlisted share links
 *   /m       stored images and files (ADR-0007)
 *   /api/health  deployment check (no data, fingerprints only)
 *
 * Redirects are a convenience, not the security boundary: route
 * handlers and server actions still check the session themselves.
 */
import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/", "/demo", "/u", "/embed", "/s", "/m", "/api/health"],
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:html|svg|png|jpg|webp)$).*)",
  ],
};
