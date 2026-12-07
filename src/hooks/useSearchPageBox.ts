/**
 * src/hooks/useSearchPageBox.ts
 *
 * The /search page's own search box — the navbar box on desktop, the box at
 * the top of the page on phones. Both are bound to `?q=` (the page renders
 * the results), and ↵ commits the term to recent searches and leaves the box.
 */
import type { KeyboardEvent } from "react";
import { useUrlSearchQuery } from "./useUrlSearchQuery";
import { useRecentSearches } from "./useRecentSearches";
import { REMOTE_DEBOUNCE_MS } from "./useAnimeSearch";
import { isComposingKey } from "../utils/keyboard";

export function useSearchPageBox() {
  // Doesn't drop `page`: search mode has no pages, and the browse `?page=`
  // is kept for when the box is cleared.
  const { query, setQuery, settledQuery } = useUrlSearchQuery(
    REMOTE_DEBOUNCE_MS,
    false
  );
  const { remember } = useRecentSearches();

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(event)) return;
    if (event.key === "Enter") remember(query);
    if (event.key === "Enter" || event.key === "Escape") {
      event.currentTarget.blur();
    }
  };

  return {
    query,
    setQuery,
    /** What AniList is (or will be) searched for: the box once it's still. */
    settledQuery,
    handleKeyDown,
    /** Browse is "where you are" until something is typed. */
    browseActive: query.trim() === "",
  };
}
