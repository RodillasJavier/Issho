/**
 * src/hooks/usePatchSearchParams.ts
 *
 * The one writer for view state kept in the URL (page, filters, sort,
 * search), so every such write behaves alike: it edits only the keys it
 * names, it edits the current history entry rather than pushing one (Back
 * leaves the list instead of replaying every click), and it keeps the
 * scroll position — without `preventScrollReset`, ScrollRestoration treats
 * each write as a new page and jumps to the top.
 */
import { useSearchParams, type NavigateOptions } from "react-router";

const URL_STATE_NAV: NavigateOptions = {
  replace: true,
  preventScrollReset: true,
};

/** Copy of `prev` with each key set, or deleted when its value is `null`. */
const patchSearchParams = (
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

export function usePatchSearchParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const patch = (changes: Record<string, string | null>) =>
    setSearchParams((prev) => patchSearchParams(prev, changes), URL_STATE_NAV);
  return [searchParams, patch] as const;
}
