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
import { readStoredChoice, storeChoice } from "../utils/storedChoice";
import { useUrlParam } from "./useUrlParam";

const readStoredView = (): FeedView =>
  readStoredChoice(FEED_VIEW_STORAGE_KEY, isFeedView, DEFAULT_FEED_VIEW);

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
    storeChoice(FEED_VIEW_STORAGE_KEY, next);
    setUrlView(next);
  };

  return [view, setView] as const;
}
