/**
 * src/constants/listView.ts
 *
 * The levels a profile's list can be viewed at: one card per series (the
 * default), one per season, or both. See `cardsForView` in
 * utils/listEntries.ts for how each is derived.
 */
import { isOneOf } from "../utils/enumGuard";

export type ListView = "series" | "seasons" | "all";

/** The views in the order the toggle offers them; the default comes first. */
export const LIST_VIEWS: ListView[] = ["series", "seasons", "all"];

export const LIST_VIEW_COPY: Record<
  ListView,
  {
    label: string;
    /** What the toolbar's result count calls one card, and several */
    countNoun: { one: string; many: string };
  }
> = {
  series: { label: "Series", countNoun: { one: "series", many: "series" } },
  seasons: { label: "Seasons", countNoun: { one: "season", many: "seasons" } },
  all: { label: "All", countNoun: { one: "title", many: "titles" } },
};

export const DEFAULT_LIST_VIEW: ListView = "series";

export const isListView = isOneOf<ListView>(LIST_VIEWS);

/**
 * The noun for `count` cards in a view: "1 season", "8 seasons".
 *
 * @param view the selected view
 * @param count how many cards the noun describes
 * @returns the singular or plural noun
 */
export const listViewNoun = (view: ListView, count: number): string => {
  const { one, many } = LIST_VIEW_COPY[view].countNoun;
  return count === 1 ? one : many;
};
