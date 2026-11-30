/**
 * /demo — the clickable prototype, for people who want to look around
 * without making an account. A static document (public/bakingsoda-demo.html)
 * with sample data; nothing here touches the database.
 */
import Link from "next/link";

export const metadata = { title: "bakingsoda — demo" };

export default function DemoPage() {
  return (
    <main className="prototype-shell">
      <iframe className="prototype-frame" src="/bakingsoda-demo.html" title="bakingsoda demo" />
      <Link
        href="/auth/sign-up"
        className="fixed bottom-4 right-4 z-10 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-card"
      >
        make it yours — sign up
      </Link>
    </main>
  );
}
