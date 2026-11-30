/**
 * The sign-in / sign-up card. Why one component: the two forms differ
 * by a name field and which Better Auth method they call, and keeping
 * them together keeps the copy and error handling consistent.
 */
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

type Mode = "sign-in" | "sign-up";

/** Only follow same-site paths after sign-in; anything else goes to the board. */
function safeRedirect(to: string | null) {
  return to && to.startsWith("/") && !to.startsWith("//") ? to : "/board";
}

/** Turn auth failures into product copy. */
function errorCopy({ status, message }: { status?: number; message?: string }) {
  if (status === 401 || /invalid email or password/i.test(message ?? "")) {
    return "that email and password don't match.";
  }
  if (/already exists/i.test(message ?? "")) {
    return "there's already an account with that email. sign in instead?";
  }
  return message?.toLowerCase() || "something went wrong. try again?";
}

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    // The Neon SDK sometimes returns { error } and sometimes throws (it
    // throws on a wrong password), so both paths land in the same place.
    let failure: { status?: number; message?: string } | null = null;
    try {
      const { error } =
        mode === "sign-up"
          ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
          : await authClient.signIn.email({ email, password });
      failure = error ?? null;
    } catch (thrown) {
      failure = thrown instanceof Error ? thrown : { message: String(thrown) };
    }

    if (failure) {
      setError(errorCopy(failure));
      setPending(false);
      return;
    }
    router.replace(safeRedirect(params.get("redirectTo")));
    router.refresh();
  }

  const isSignUp = mode === "sign-up";
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm rounded-2xl bg-white p-7 shadow-card"
      >
        <h1 className="font-display text-2xl font-bold text-ink">
          {isSignUp ? "start a project" : "welcome back"}
        </h1>
        <p className="mt-1 text-sm text-mut">
          {isSignUp
            ? "make an account to save what inspires you."
            : "sign in to your inspiration."}
        </p>

        <div className="mt-6 space-y-3">
          {isSignUp && <Field name="name" label="name" autoComplete="name" />}
          <Field name="email" label="email" type="email" autoComplete="email" />
          <Field
            name="password"
            label="password"
            type="password"
            minLength={8}
            autoComplete={isSignUp ? "new-password" : "current-password"}
          />
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-accent">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-6 w-full rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "one sec…" : isSignUp ? "sign up" : "sign in"}
        </button>

        <p className="mt-5 text-center text-sm text-mut">
          {isSignUp ? "already have an account? " : "new here? "}
          <Link
            href={isSignUp ? "/auth/sign-in" : "/auth/sign-up"}
            className="font-medium text-ink underline underline-offset-2"
          >
            {isSignUp ? "sign in" : "sign up"}
          </Link>
        </p>
        <p className="mt-3 border-t border-bor pt-4 text-center text-sm text-mut">
          just looking?{" "}
          <Link href="/demo" className="font-medium text-ink underline underline-offset-2">
            try the demo version
          </Link>
        </p>
      </form>
    </main>
  );
}

function Field({
  label,
  ...input
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-mut">{label}</span>
      <input
        required
        {...input}
        className="mt-1 w-full rounded-full border border-bor bg-white px-4 py-2 text-sm text-ink outline-none focus:border-ink"
      />
    </label>
  );
}
