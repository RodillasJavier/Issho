/**
 * src/hooks/useRecentSearches.ts
 *
 * The last few searches the viewer committed (Enter, "See all results", or
 * opening a result), kept in localStorage per account so a shared browser
 * doesn't show one person's searches to the next — and per site, since a
 * manga search is no use on the anime site. Device-local on purpose:
 * nothing about it is worth a round trip or a table.
 */
import { useCallback, useState } from "react";
import { useAuth } from "./useAuth";
import { useMediaMode } from "./useMediaMode";
import type { MediaType } from "../types/database.types";

const MAX_RECENT = 5;
// Anime keeps the key it had before there was a manga site, so nobody's
// existing recents vanish.
const storageKey = (userId: string | undefined, mode: MediaType) =>
  `issho.recentSearches.${mode === "manga" ? "manga." : ""}${userId ?? "anon"}`;

/** `key` is null while the session is still being looked up. */
const read = (key: string | null): string[] => {
  if (!key) return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

export function useRecentSearches() {
  const { user, initializing } = useAuth();
  const { mode } = useMediaMode();
  // Whose searches these are isn't known until the session lookup settles:
  // show none, and record none, rather than reading or writing the
  // signed-out list on a signed-in viewer's behalf.
  const key = initializing ? null : storageKey(user?.id, mode);
  // Re-read whenever the key changes (sign in/out) — the "adjust state when
  // a prop changes" pattern, so there's no flash of the previous account's.
  const [state, setState] = useState(() => ({ key, items: read(key) }));
  if (state.key !== key) setState({ key, items: read(key) });

  const remember = useCallback(
    (term: string) => {
      const trimmed = term.trim();
      if (!key || !trimmed) return;
      const next = [
        trimmed,
        ...read(key).filter(
          (item) => item.toLowerCase() !== trimmed.toLowerCase()
        ),
      ].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage full or disabled: recents are a nicety, not state.
      }
      setState({ key, items: next });
    },
    [key]
  );

  return { recent: state.items, remember } as const;
}
