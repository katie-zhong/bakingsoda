/**
 * The signed-in user, for server components and server actions. Why
 * this exists: proxy.ts redirects signed-out visitors, but redirects
 * are not the security boundary — every read of private data and every
 * write checks the session itself, through here.
 */
import { redirect } from "next/navigation";
import { auth } from "./server";

export type User = { id: string; name: string; email: string };

export async function currentUser(): Promise<User | null> {
  const { data } = await auth.getSession();
  const u = data?.user;
  return u ? { id: u.id, name: u.name, email: u.email } : null;
}

/** For pages: send signed-out visitors to sign in. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/auth/sign-in");
  return user;
}

/** For server actions: fail loudly instead of redirecting mid-mutation. */
export async function requireUserForAction(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new Error("sign in first");
  return user;
}
