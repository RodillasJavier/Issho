/**
 * src/constants/search.ts
 *
 * Shared identifiers for the global anime search, so the navbar's keyboard
 * shortcut can find whichever search box is on screen.
 */

/** The /search page's own (mobile-only) search box. */
export const SEARCH_PAGE_INPUT_ID = "search-page-input";

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere — shown in tooltips. */
export const SEARCH_SHORTCUT_LABEL =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.userAgent)
    ? "⌘K"
    : "Ctrl K";
