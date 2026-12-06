/**
 * src/constants/listView.ts
 *
 * The levels a profile's list can be viewed at: one card per series (the
 * default), one per season, or both. See `cardsForView` in
 * utils/listEntries.ts for how each is derived.
 */
import { isOneOf } from "../utils/enumGuard";

export type ListView = "series" | "seasons" | "all";

export const LIST_VIEW_OPTIONS: {
  key: ListView;
  label: string;
  /** What the toolbar's result count calls the cards in this view */
  countNoun: string;
}[] = [
  { key: "series", label: "Series", countNoun: "series" },
  { key: "seasons", label: "Seasons", countNoun: "seasons" },
  { key: "all", label: "All", countNoun: "titles" },
];

export const DEFAULT_LIST_VIEW: ListView = "series";

export const isListView = isOneOf<ListView>(
  LIST_VIEW_OPTIONS.map((option) => option.key)
);
