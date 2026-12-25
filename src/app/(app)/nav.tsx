"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ owner }: { owner: boolean }) {
  const path = usePathname();
  const links = [
    ...(owner ? [["/", "Home"]] : []),
    ["/scan", "Entry"],
    ["/members", "Members"],
    ["/fees", "Fees"],
    ["/gym", "Gym"],
  ];
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 border-t border-neutral-300 bg-white pb-[env(safe-area-inset-bottom)] print:hidden"
    >
      <div className="mx-auto flex max-w-2xl">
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
              className={`flex min-h-16 flex-1 items-center justify-center border-t-4 text-base font-semibold ${
                here ? "border-accent text-accent" : "border-white"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
