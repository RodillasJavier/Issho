/**
 * src/utils/searchParams.ts
 *
 * Shared plumbing for view state kept in the URL (page, filters, sort,
 * search). Every such write goes through `patchSearchParams` with
 * `URL_STATE_NAV`, so they all behave alike: they edit the current history
 * entry rather than pushing one (Back leaves the list instead of replaying
 * every click), and they keep the scroll position — without
 * `preventScrollReset`, ScrollRestoration treats each write as a new page
 * and jumps to the top.
 */
import type { NavigateOptions } from "react-router";

export const URL_STATE_NAV: NavigateOptions = {
  replace: true,
  preventScrollReset: true,
};

/** Copy of `prev` with each key set, or deleted when its value is `null`. */
export const patchSearchParams = (
  prev: URLSearchParams,
  patch: Record<string, string | null>
): URLSearchParams => {
  const next = new URLSearchParams(prev);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  return next;
};
