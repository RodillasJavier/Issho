/** src/constants/animeFormat.test.ts */
import { describe, expect, it } from "vitest";
import { formatLabel, printFormatLabel } from "./animeFormat";

describe("formatLabel", () => {
  it.each([
    ["TV", "TV"],
    ["TV_SHORT", "TV Short"],
    ["MOVIE", "Movie"],
    ["SPECIAL", "Special"],
    ["OVA", "OVA"],
    ["ONA", "ONA"],
    ["MUSIC", "Music"],
    ["MANGA", "Manga"],
    ["ONE_SHOT", "One-shot"],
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

describe("printFormatLabel", () => {
  it.each([
    ["MANGA", "JP", "Manga"],
    ["MANGA", "KR", "Manhwa"],
    ["MANGA", "CN", "Manhua"],
    ["MANGA", "TW", "Manhua"],
    ["MANGA", null, "Manga"],
    // A one-shot is a one-shot wherever it was drawn.
    ["ONE_SHOT", "KR", "One-shot"],
  ])("calls %s from %s a %s", (format, country, expected) => {
    expect(printFormatLabel({ format, country_of_origin: country })).toBe(
      expected
    );
  });
});
