/**
 * Root layout. Type system (per the Figma design contract): Syne for
 * display, Inter for body, JetBrains Mono for code. Loaded with a
 * stylesheet link rather than next/font so builds don't need to reach
 * Google at build time; system fonts stand in until they arrive.
 */
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "bakingsoda",
  description:
    "a provenance board for makers — the arrow between what inspired you and what you shipped.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- one root layout, loaded once */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        />
      </head>
      <body className="bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}
