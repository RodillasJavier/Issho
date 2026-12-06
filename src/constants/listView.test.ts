/** src/constants/listView.test.ts */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIST_VIEW,
  LIST_VIEWS,
  isListView,
  listViewNoun,
} from "./listView";

describe("isListView", () => {
  it.each(["series", "seasons", "all"])("accepts %s", (value) => {
    expect(isListView(value)).toBe(true);
  });

  it.each([null, "", "season", "SERIES", "franchise"])(
    "rejects %s, so a stale or hand-edited ?view= reads as the default",
    (value) => {
      expect(isListView(value)).toBe(false);
    }
  );

  it("offers the default view first", () => {
    expect(LIST_VIEWS[0]).toBe(DEFAULT_LIST_VIEW);
  });
});

describe("listViewNoun", () => {
  it.each([
    ["series", 1, "series"],
    ["series", 5, "series"],
    ["seasons", 1, "season"],
    ["seasons", 0, "seasons"],
    ["seasons", 8, "seasons"],
    ["all", 1, "title"],
    ["all", 11, "titles"],
  ] as const)("%s x%i -> %s", (view, count, noun) => {
    expect(listViewNoun(view, count)).toBe(noun);
  });
});
