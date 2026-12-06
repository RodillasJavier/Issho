/** src/constants/listView.test.ts */
import { describe, expect, it } from "vitest";
import { DEFAULT_LIST_VIEW, LIST_VIEW_OPTIONS, isListView } from "./listView";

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
    expect(LIST_VIEW_OPTIONS[0].key).toBe(DEFAULT_LIST_VIEW);
  });
});
