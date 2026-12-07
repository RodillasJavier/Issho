/**
 * src/constants/feedView.ts
 *
 * The home feed's layouts: poster cards or dense rows. Kept in the URL as
 * `?view=` and remembered in localStorage (see useFeedView).
 */
import { LayoutGrid, List, type LucideIcon } from "lucide-react";
import { isOneOf } from "../utils/enumGuard";

export type FeedView = "cards" | "list";

export const DEFAULT_FEED_VIEW: FeedView = "cards";

export const FEED_VIEWS: {
  value: FeedView;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: "cards", label: "Cards", icon: LayoutGrid },
  { value: "list", label: "List", icon: List },
];

export const isFeedView = isOneOf<FeedView>(
  FEED_VIEWS.map((option) => option.value)
);

export const FEED_VIEW_STORAGE_KEY = "issho.feedView";

/** Each layout's container — shared with FeedSkeleton so loading matches. */
export const FEED_VIEW_LAYOUT: Record<FeedView, string> = {
  cards:
    "grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5",
  list: "flex flex-col gap-2",
};
