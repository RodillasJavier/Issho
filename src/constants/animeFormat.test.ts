/** src/constants/animeFormat.test.ts */
import { describe, expect, it } from "vitest";
import { formatLabel } from "./animeFormat";

describe("formatLabel", () => {
  it.each([
    ["TV", "TV"],
    ["TV_SHORT", "TV Short"],
    ["MOVIE", "Movie"],
    ["SPECIAL", "Special"],
    ["OVA", "OVA"],
    ["ONA", "ONA"],
    ["MUSIC", "Music"],
  ])("labels %s as %s", (format, expected) => {
    expect(formatLabel(format)).toBe(expected);
  });

  it("falls back to the raw value for a format it doesn't know", () => {
    expect(formatLabel("NEW_FORMAT")).toBe("NEW_FORMAT");
  });

  it.each([null, undefined, ""])("returns null for %j", (format) => {
    expect(formatLabel(format)).toBeNull();
  });
});
