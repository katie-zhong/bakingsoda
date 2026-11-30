/**
 * /auth/sign-up. Email and password only for now; Google and GitHub
 * can be added in Neon Auth later without changing our tables.
 */
import { Suspense } from "react";
import { AuthForm } from "../auth-form";

export default function SignUpPage() {
  return (
    <Suspense>
      <AuthForm mode="sign-up" />
    </Suspense>
  );
}
