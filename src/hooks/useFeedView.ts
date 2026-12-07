/**
 * src/hooks/useFeedView.ts
 *
 * The home feed's cards/list layout. A valid `?view=` wins, so Back from an
 * entry and shared links land on the layout they left; without one, the
 * viewer's last choice (localStorage) applies, then cards.
 *
 * Switching keeps `?page=`: both layouts page the same list at the same
 * size, so page N holds the same entries either way.
 */
import { useState } from "react";
import {
  DEFAULT_FEED_VIEW,
  FEED_VIEW_STORAGE_KEY,
  isFeedView,
  type FeedView,
} from "../constants/feedView";
import { useUrlParam } from "./useUrlParam";

// Storage can throw (Safari private mode, blocked site data); the layout is
// a nicety, so a failure just means "no remembered choice".
const readStoredView = (): FeedView => {
  try {
    const stored = localStorage.getItem(FEED_VIEW_STORAGE_KEY);
    return isFeedView(stored) ? stored : DEFAULT_FEED_VIEW;
  } catch {
    return DEFAULT_FEED_VIEW;
  }
};

const storeView = (view: FeedView) => {
  try {
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, view);
  } catch {
    // See readStoredView.
  }
};

export function useFeedView() {
  // Read once per mount, not per render: re-reading would let a choice made
  // in another tab flip this one mid-visit (on a focus refetch, say). A fresh
  // visit remounts the feed, so it still picks up the latest choice.
  const [stored, setStored] = useState(readStoredView);
  const [view, setUrlView] = useUrlParam(
    "view",
    DEFAULT_FEED_VIEW,
    isFeedView,
    {
      keepPage: true,
      fallback: stored,
    }
  );

  const setView = (next: FeedView) => {
    if (next === view) return;
    // The default is written as an absent param, which reads `stored` — so
    // it has to move with the choice, not just localStorage.
    setStored(next);
    storeView(next);
    setUrlView(next);
  };

  return [view, setView] as const;
}
