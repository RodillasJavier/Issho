/**
 * src/hooks/useUrlPage.ts
 *
 * Pagination for a client-side-sliced list, with the page stored in the URL
 * as a 1-indexed `?page=` (absent on page 1) rather than in component state
 * — so Back from a detail page lands on the page the viewer left, not page 1
 * (#51). Writes go through `URL_STATE_NAV`, so paging neither adds history
 * entries nor scrolls.
 *
 * Resetting to page 1 belongs to whatever makes this "a different list":
 * `useUrlParam` drops `page` in the same write as the filter it changes,
 * and a link to another route carries no `?page=` in the first place.
 *
 * `items` is `undefined` until the caller's data has loaded — distinct from
 * `[]`. The page is always clamped into range for rendering; once `items`
 * is known, an out-of-range `?page=` (a stale link, or a refetch that
 * shrank the list) is also rewritten in the URL so the address bar matches
 * the screen. Clamping against a list that hasn't loaded would wipe a valid
 * `?page=2` from a direct link before the data arrived.
 */
import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { patchSearchParams, URL_STATE_NAV } from "../utils/searchParams";

export const PAGE_PARAM = "page";

export function useUrlPage<T>(
  items: readonly T[] | undefined,
  pageSize: number
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = Number.parseInt(searchParams.get(PAGE_PARAM) ?? "", 10);
  const requestedPage = Number.isFinite(parsed) && parsed >= 1 ? parsed - 1 : 0;
  const pageCount = Math.max(1, Math.ceil((items?.length ?? 0) / pageSize));
  const pageNumber = Math.min(requestedPage, pageCount - 1);

  const setPageNumber = (next: number) => {
    setSearchParams(
      (prev) =>
        patchSearchParams(prev, {
          [PAGE_PARAM]: next > 0 ? String(next + 1) : null,
        }),
      URL_STATE_NAV
    );
  };

  const isLoaded = items !== undefined;
  useEffect(() => {
    if (isLoaded && pageNumber !== requestedPage) setPageNumber(pageNumber);
    // setPageNumber is deliberately excluded: it closes over setSearchParams,
    // whose identity react-router doesn't keep stable across navigations, and
    // its functional updater never needs a fresh one. This should only react
    // to the clamp itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, pageNumber, requestedPage]);

  return {
    pageNumber,
    pageCount,
    pageItems: (items ?? []).slice(
      pageNumber * pageSize,
      (pageNumber + 1) * pageSize
    ),
    // Pagination disables its buttons at either end; these clamp anyway.
    goPrev: () => setPageNumber(Math.max(0, pageNumber - 1)),
    goNext: () => setPageNumber(Math.min(pageCount - 1, pageNumber + 1)),
  } as const;
}
