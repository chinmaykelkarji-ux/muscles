import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Muscles",
  description: "Gym members, entry and fees",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN">
      <body>
        <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>
      </body>
    </html>
  );
}
