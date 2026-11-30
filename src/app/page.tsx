/**
 * Landing (public). Signed-in visitors go straight to their inspiration;
 * everyone else gets the pitch and three doors: sign up, sign in, or
 * look around the demo without an account.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await currentUser()) redirect("/board");
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4 py-12">
      <div className="w-full max-w-xl">
        <p className="font-display text-2xl font-bold text-ink">
          bakingsoda<span className="text-accent">.</span>
        </p>
        <h1 className="mt-8 font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-5xl">
          for the experiments that start from a spark
        </h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-mut">
          paste anything (a tweet, a pin, a substack post), leave notes on how it inspired you, and share the whole project
          story as one beautiful link
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/auth/sign-up" className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white">
            start a project
          </Link>
          <Link href="/demo" className="rounded-full border border-bor bg-white px-6 py-3 text-sm font-medium text-ink hover:border-ink">
            look around the demo
          </Link>
          <Link href="/auth/sign-in" className="px-2 py-3 text-sm text-mut hover:text-ink">
            sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
