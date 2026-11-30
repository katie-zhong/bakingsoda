/**
 * Sign out, then back to the landing page. Lives next to the board until
 * the app has shared chrome to put it in.
 */
"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await authClient.signOut();
        router.replace("/");
        router.refresh();
      }}
      className="rounded-full border border-bor bg-white px-4 py-1.5 text-sm text-ink"
    >
      sign out
    </button>
  );
}
