/**
 * Every auth request (sign up, sign in, sign out, get session) comes
 * through here and is forwarded to Neon Auth. Keeping it same-origin
 * means session cookies belong to bakingsoda, not to a third party.
 */
import { auth } from "@/lib/auth/server";

export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
