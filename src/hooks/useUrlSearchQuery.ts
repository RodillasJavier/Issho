/**
 * src/hooks/useUrlSearchQuery.ts
 *
 * A free-text search box whose value is kept in the URL (`?q=`, absent when
 * empty), so Back from a result restores the search the viewer left (#51).
 * Every keystroke writes `q` (a replace navigation, so no history spam):
 * writing only once typing settled lost the search whenever a result was
 * clicked inside the debounce window, and flushing on unmount can't work,
 * since by then the history entry to patch is no longer the current one.
 *
 * `dropsPage` decides whether a new search resets `useUrlPage`'s `page`
 * (true when the search narrows the paginated list itself), in the same
 * write, so a later page never renders against the new, shorter results.
 *
 * Returns `query` (the box's live text) and `settledQuery` (what consumers
 * should filter or fetch by: the text once it has been still for `delayMs`,
 * or the URL's value on the render where the URL changed under the box).
 */
import { useState } from "react";
import { PAGE_PARAM } from "./useUrlPage";
import { useDebouncedValue } from "./useDebouncedValue";
import { usePatchSearchParams } from "./usePatchSearchParams";

const QUERY_PARAM = "q";

export function useUrlSearchQuery(delayMs: number, dropsPage: boolean) {
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const urlQuery = searchParams.get(QUERY_PARAM) ?? "";
  const [query, setQueryState] = useState(urlQuery);
  const debouncedQuery = useDebouncedValue(query, delayMs);

  // The box can't simply mirror `urlQuery`: react-router applies navigations
  // as transitions, so the URL trails the box by a render or more (and may
  // pass through intermediate values) — a controlled input fed from it would
  // drop keystrokes. So the box keeps its own state, and `urlQuery` only
  // overrides it when the URL changes to something this box didn't write:
  // a nav link to this same page (which remounts nothing), Back/Forward,
  // switching profiles, a hand-edited URL.
  //
  // `pendingWrites` holds what the box has written that the URL hasn't
  // caught up to yet; `lastSeenUrlQuery` tells "the URL changed" from "the
  // URL is still whatever it was". Both are state, not refs, because they're
  // read during render.
  const [pendingWrites, setPendingWrites] = useState<readonly string[]>([]);
  const [lastSeenUrlQuery, setLastSeenUrlQuery] = useState(urlQuery);
  // The value an external reset put in the box, until the next keystroke.
  // `debouncedQuery` would serve the pre-reset text for another `delayMs`.
  const [resetQuery, setResetQuery] = useState<string | null>(null);
  const isExternalReset =
    urlQuery !== lastSeenUrlQuery && !pendingWrites.includes(urlQuery);

  // Adjusted during render rather than in an effect (React's "adjusting
  // state when a prop changes" pattern): avoids an extra cascading render,
  // and is safe under StrictMode's double-rendering since each condition is
  // false the second time through once the first render's setState lands.
  if (urlQuery !== lastSeenUrlQuery) {
    setLastSeenUrlQuery(urlQuery);
  }
  if (isExternalReset) {
    setQueryState(urlQuery);
    setResetQuery(urlQuery);
    setPendingWrites([]);
  } else if (pendingWrites.length > 0 && urlQuery === pendingWrites.at(-1)) {
    // Caught up. Checked even when the URL didn't change, since navigations
    // that net out to no change (type then delete) never produce one.
    setPendingWrites([]);
  }

  const setQuery = (value: string) => {
    setQueryState(value);
    setResetQuery(null);
    setPendingWrites((pending) => [...pending, value]);
    patchSearchParams({
      [QUERY_PARAM]: value === "" ? null : value,
      ...(dropsPage && { [PAGE_PARAM]: null }),
    });
  };

  return {
    query,
    setQuery,
    // A reset came from the URL, not a keystroke, so it's settled already.
    // `isExternalReset` covers the render before `resetQuery` lands.
    settledQuery: isExternalReset ? urlQuery : (resetQuery ?? debouncedQuery),
  } as const;
}
