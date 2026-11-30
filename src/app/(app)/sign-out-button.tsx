/**
 * Sign out, then back to the landing page. Lives in the app sidebar.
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
      className="shrink-0 rounded-full border border-bor bg-white px-3 py-1 text-xs text-ink hover:border-ink"
    >
      sign out
    </button>
  );
}
