/**
 * src/hooks/useUrlPage.ts
 *
 * Pagination for a client-side-sliced list, with the page stored in the URL
 * as a 1-indexed `?page=` (absent on page 1) rather than in component state
 * — so Back from a detail page lands on the page the viewer left, not page 1
 * (#51). Writes go through `usePatchSearchParams`, so paging neither adds
 * history entries nor scrolls.
 *
 * Resetting to page 1 belongs to whatever makes this "a different list":
 * `useUrlParam` drops `page` in the same write as the filter it changes,
 * `useUrlSearchQuery` does the same for a search box, and a link to another
 * route carries no `?page=` in the first place.
 *
 * The page is always clamped into range for rendering. Once the list is
 * complete (`isLoaded`, by default "`items` is defined"), a `?page=` that
 * doesn't match the page on screen — out of range (a stale link, a refetch
 * that shrank the list) or malformed (`0`, `abc`, an explicit `1`) — is
 * also rewritten so the address bar matches the screen. Rewriting against a
 * list that hasn't fully loaded would wipe a valid `?page=2` from a Back
 * nav before the data arrived, so a caller whose list arrives in stages
 * passes the partial `items` (they still render) with `isLoaded` false.
 */
import { useEffect } from "react";
import { usePatchSearchParams } from "./usePatchSearchParams";

export const PAGE_PARAM = "page";

export function useUrlPage<T>(
  items: readonly T[] | undefined,
  pageSize: number,
  isLoaded: boolean = items !== undefined
) {
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const rawPage = searchParams.get(PAGE_PARAM);
  const parsed = Number.parseInt(rawPage ?? "", 10);
  const requestedPage = Number.isFinite(parsed) && parsed >= 1 ? parsed - 1 : 0;
  const pageCount = Math.max(1, Math.ceil((items?.length ?? 0) / pageSize));
  const pageNumber = Math.min(requestedPage, pageCount - 1);

  const setPageNumber = (next: number) =>
    patchSearchParams({ [PAGE_PARAM]: next > 0 ? String(next + 1) : null });

  const canonicalPage = pageNumber > 0 ? String(pageNumber + 1) : null;
  useEffect(() => {
    if (isLoaded && rawPage !== canonicalPage) setPageNumber(pageNumber);
    // setPageNumber is deliberately excluded: it wraps react-router's
    // setter, whose identity isn't stable across navigations. Safe because
    // this effect runs on the render that produced its closure, so the URL
    // it patches from is current; react-router hands the updater the params
    // from that render, not the latest URL. This should only react to the
    // clamp itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, rawPage, canonicalPage]);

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
