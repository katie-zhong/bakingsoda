/**
 * The board — masonry grid of saved items, "the counter" + filters.
 * Design contract: Figma "01 · the board".
 * TODO(next): query items for the signed-in user, render card variants
 * per item.kind (each kind has its own card anatomy — see mockup).
 *
 * For now it proves sign-in works: it reads the session on the server
 * and greets whoever is signed in.
 */
import { auth } from "@/lib/auth/server";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const { data: session } = await auth.getSession();
  const name = session?.user?.name || session?.user?.email;

  return (
    <main className="min-h-dvh bg-paper p-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-ink">hi, {name}</h1>
        <SignOutButton />
      </div>
      <p className="mt-2 text-sm text-mut">the board — coming out of the oven</p>
    </main>
  );
}
