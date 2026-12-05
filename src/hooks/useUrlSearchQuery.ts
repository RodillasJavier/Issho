/**
 * src/hooks/useUrlSearchQuery.ts
 *
 * A free-text search box whose value is kept in the URL (`?q=`, absent when
 * empty), so Back from a result restores the search the viewer left (#51).
 * The box itself updates on every keystroke; the URL catches up once the
 * text has been still for `delayMs`, so typing doesn't navigate per key.
 *
 * `dropsPage` decides whether a new search resets `useUrlPage`'s `page`
 * (true when the search narrows the paginated list itself). It's dropped
 * on the keystroke, not when the URL write lands, so a later page doesn't
 * briefly render against the new, shorter results.
 *
 * Returns `query` (the box's live text) and `settledQuery` (what the list
 * should filter by: the debounced text, or the URL's value on the render
 * where the URL changed under the box).
 */
import { useEffect, useState } from "react";
import { PAGE_PARAM } from "./useUrlPage";
import { useDebouncedValue } from "./useDebouncedValue";
import { usePatchSearchParams } from "./usePatchSearchParams";

const QUERY_PARAM = "q";

export function useUrlSearchQuery(delayMs: number, dropsPage: boolean) {
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const urlQuery = searchParams.get(QUERY_PARAM) ?? "";
  const [query, setQueryState] = useState(urlQuery);
  const debouncedQuery = useDebouncedValue(query, delayMs);

  // The last `q` value read from the URL, so the render-time adjustment
  // below can tell "the URL changed under us" (a fresh nav link to this
  // same page, e.g. clicking "My List" while already on it, which remounts
  // nothing; Back/Forward; switching profiles; a hand-edited URL) from "the
  // URL is still whatever it was." Comparing against `query` directly would
  // misfire on every keystroke, since `query` updates immediately while the
  // URL only catches up once the debounced write-back below runs.
  // `useState`, not `useRef`: this comparison runs during render, where
  // refs can't be read.
  const [lastSyncedQuery, setLastSyncedQuery] = useState(urlQuery);
  const isExternalReset = urlQuery !== lastSyncedQuery;

  // Adjusted during render rather than in an effect (React's "adjusting
  // state when a prop changes" pattern): avoids an extra cascading render,
  // and is safe under StrictMode's double-rendering since the condition is
  // false the second time through once the first render's setState lands.
  if (isExternalReset) {
    setLastSyncedQuery(urlQuery);
    setQueryState(urlQuery);
  }

  // Writes the debounced query to the URL once it settles on something the
  // URL doesn't already reflect. Deliberately compares against `urlQuery`
  // (read, not listed as a dependency) rather than `lastSyncedQuery`: an
  // external reset updates `query` (and, `delayMs` later, `debouncedQuery`)
  // well before this effect should react, and by the time `debouncedQuery`
  // settles, `urlQuery` has already caught up, so the comparison finds no
  // diff and skips. Depending on `urlQuery` instead would fire this effect
  // immediately on every external reset, before `debouncedQuery` caught
  // up, clobbering the reset with a stale re-write.
  //
  // `patchSearchParams` is excluded too: react-router's setter isn't
  // referentially stable across navigations. That's safe only because this
  // effect runs on the render that produced its closure, so the URL it
  // patches from is current. React-router hands the updater the params from
  // that render, not the latest URL.
  useEffect(() => {
    if (debouncedQuery === urlQuery) return;
    patchSearchParams({
      [QUERY_PARAM]: debouncedQuery === "" ? null : debouncedQuery,
      ...(dropsPage && { [PAGE_PARAM]: null }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  const setQuery = (value: string) => {
    setQueryState(value);
    // Skipped when there's no `page` to clear: every keystroke calls this,
    // and most of them don't need a navigation at all.
    if (dropsPage && searchParams.has(PAGE_PARAM)) {
      patchSearchParams({ [PAGE_PARAM]: null });
    }
  };

  return {
    query,
    setQuery,
    // `debouncedQuery` hasn't caught up on the render where an external
    // reset just fired, and `urlQuery` is already settled then (it came from
    // the URL, not a keystroke).
    settledQuery: isExternalReset ? urlQuery : debouncedQuery,
  } as const;
}
