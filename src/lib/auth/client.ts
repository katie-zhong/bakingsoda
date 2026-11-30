/**
 * Browser-side auth. Why this exists: client components (the sign-in
 * and sign-up forms, the sign-out button) need the Better Auth methods
 * — signUp.email, signIn.email, signOut. The client takes no arguments
 * because it talks to our own /api/auth route, never to Neon directly.
 */
"use client";

import { createAuthClient } from "@neon/auth/next";

export const authClient = createAuthClient();
