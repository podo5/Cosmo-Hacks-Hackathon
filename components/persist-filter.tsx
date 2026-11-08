"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const KEY = "cc-feed-filter";

/** Remembers the last feed filter and restores it when you come back to /home. */
export function PersistFilter({ current, hasFilter }: { current: string; hasFilter: boolean }) {
  const router = useRouter();

  useEffect(() => {
    try {
      if (hasFilter) {
        localStorage.setItem(KEY, current);
        return;
      }
      const saved = localStorage.getItem(KEY);
      if (saved && saved !== "all") {
        router.replace(`/home?filter=${encodeURIComponent(saved)}`);
      }
    } catch {
      // localStorage can be unavailable in private mode; the URL still works.
    }
  }, [current, hasFilter, router]);

  return null;
}
