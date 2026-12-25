"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, string> = {
  "/": "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  "/scan":
    "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8.5 8.5h7v7h-7z",
  "/members":
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2.1.8 3.5 2.8 3.5 5.5",
  "/fees": "M7 4h10M7 8.5h10M7 13h3a4.5 4.5 0 0 0 0-9M7 13l7.5 7",
  "/gym": "M7.5 6v12M16.5 6v12M4 9v6M20 9v6M7.5 12h9",
};

export function Nav({ owner }: { owner: boolean }) {
  const path = usePathname();
  const links = [
    ...(owner ? [["/", "Home"]] : []),
    ["/scan", "Entry"],
    ["/members", "Members"],
    ["/fees", "Fees"],
    ["/gym", "Gym"],
  ];
  // At the bottom on phones, along the top on bigger screens
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:top-0 md:bottom-auto md:border-t-0 md:border-b md:pb-0 print:hidden"
    >
      <div className="mx-auto flex max-w-2xl px-1">
        {links.map(([href, label]) => {
          const here =
            href === "/"
              ? path === "/"
              : path.startsWith(href) || (href === "/scan" && path === "/entries");
          return (
            <Link
              key={href}
              href={href}
              aria-current={here ? "page" : undefined}
              className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-base md:flex-row md:gap-2 ${
                here ? "font-semibold text-accent" : "font-medium text-neutral-600"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-6 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={here ? 2.25 : 1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={ICONS[href]} />
              </svg>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
