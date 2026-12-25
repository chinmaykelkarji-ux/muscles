"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(text: string) {
    // wait until typing pauses, so we don't search on every letter
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      next.delete("show");
      if (text.trim()) next.set("q", text.trim());
      else next.delete("q");
      router.replace(`/members?${next}`, { scroll: false });
    }, 250);
  }

  return (
    <input
      type="search"
      className="field"
      placeholder="Search name or phone"
      aria-label="Search name or phone"
      defaultValue={params.get("q") ?? ""}
      onChange={(event) => search(event.target.value)}
    />
  );
}
