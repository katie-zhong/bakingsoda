/**
 * /auth/sign-in. proxy.ts sends signed-out visitors here, with the page
 * they wanted in ?redirectTo=.
 */
import { Suspense } from "react";
import { AuthForm } from "../auth-form";

export default function SignInPage() {
  return (
    <Suspense>
      <AuthForm mode="sign-in" />
    </Suspense>
  );
}
