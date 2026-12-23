/**
 * src/constants/mediaCopy.test.ts
 *
 * The per-site wording: the same four stored statuses and the same list
 * components read as "watching" on the anime site and "reading" on the manga
 * site, and a title's length is counted in its own medium's unit.
 */
import { describe, expect, it } from "vitest";
import {
  ANIME_STATUSES,
  STATUS_OPTIONS,
  STATUS_VERBS,
  statusLabel,
} from "./animeStatus";
import { listEntryCopy } from "./listEntry";
import { MEDIA_COPY, lengthLabel, mangaLengthLine } from "./mediaCopy";
import { isMediaMode, isMediumSpecificPath } from "./mediaMode";

describe("status wording per site", () => {
  it("relabels the two statuses that name the activity", () => {
    expect(statusLabel("watching", "anime")).toBe("Watching");
    expect(statusLabel("watching", "manga")).toBe("Reading");
    expect(statusLabel("not_started", "anime")).toBe("To Watch");
    expect(statusLabel("not_started", "manga")).toBe("To Read");
  });

  it("leaves the medium-neutral statuses alone", () => {
    for (const status of ["completed", "dropped"] as const) {
      expect(statusLabel(status, "manga")).toBe(statusLabel(status, "anime"));
    }
  });

  it("offers the same four statuses, in the same order, on both sites", () => {
    const values = (media: "anime" | "manga") =>
      STATUS_OPTIONS[media].map((option) => option.value);

    expect(values("manga")).toEqual(values("anime"));
    expect([...values("anime")].sort()).toEqual([...ANIME_STATUSES].sort());
    expect(STATUS_OPTIONS.manga.map((option) => option.label)).toEqual([
      "Reading",
      "Completed",
      "Plan to read",
      "Dropped",
    ]);
  });

  it("never says someone is watching a manga", () => {
    expect(STATUS_VERBS.manga.watching).toEqual({
      you: "are reading",
      other: "is reading",
    });
    expect(STATUS_VERBS.manga.not_started.other).toBe("plans to read");
    // Values only: "watching" is still the stored status's key.
    const words = [
      ...Object.values(STATUS_VERBS.manga).flatMap((verb) => [
        verb.you,
        verb.other,
      ]),
      ...STATUS_OPTIONS.manga.flatMap((option) => [
        option.label,
        option.subtitle,
      ]),
      ...ANIME_STATUSES.map((status) => statusLabel(status, "manga")),
      ...Object.values(MEDIA_COPY.manga),
    ].join(" | ");
    expect(words).not.toMatch(/watch|anime|season|episode/i);
  });
});

describe("listEntryCopy", () => {
  it("names the medium in a manga's own lines only", () => {
    const anime = listEntryCopy("anime", "anime");
    const manga = listEntryCopy("anime", "manga");

    expect(manga.removeConfirmText).toBe("Remove this manga from your list?");
    expect(manga.viewLabel).toBe("View manga");
    expect(manga.statusHeading).toBe(anime.statusHeading);
    expect(manga.addButtonLabel).toBe(anime.addButtonLabel);
  });

  it("has no manga wording for a series: manga is flat", () => {
    expect(listEntryCopy("franchise", "manga")).toEqual(
      listEntryCopy("franchise", "anime")
    );
  });
});

describe("lengthLabel", () => {
  it("counts an anime in episodes", () => {
    const anime = { media_type: "anime" as const, episode_count: 12 };

    expect(lengthLabel(anime)).toBe("12 episodes");
    expect(lengthLabel(anime, true)).toBe("12 eps");
    expect(lengthLabel({ ...anime, episode_count: 1 }, true)).toBe("1 ep");
    expect(lengthLabel({ ...anime, episode_count: null })).toBeNull();
  });

  it("counts a manga in chapters, falling back to volumes", () => {
    const manga = {
      media_type: "manga" as const,
      episode_count: null,
      chapter_count: 327,
      volume_count: 37,
    };

    expect(lengthLabel(manga)).toBe("327 chapters");
    expect(lengthLabel(manga, true)).toBe("327 ch");
    expect(lengthLabel({ ...manga, chapter_count: null })).toBe("37 volumes");
    expect(lengthLabel({ ...manga, chapter_count: 1 })).toBe("1 chapter");
    expect(
      lengthLabel({ ...manga, chapter_count: null, volume_count: null })
    ).toBeNull();
  });

  it("never reads a manga's episode count, or an anime's chapters", () => {
    expect(
      lengthLabel({
        media_type: "manga",
        episode_count: 12,
        chapter_count: null,
      })
    ).toBeNull();
    expect(
      lengthLabel({
        media_type: "anime",
        episode_count: null,
        chapter_count: 5,
      })
    ).toBeNull();
  });
});

describe("mangaLengthLine", () => {
  it.each([
    [
      { chapter_count: 327, volume_count: 37, status: "On Hiatus" },
      "327 chapters · 37 volumes",
    ],
    [
      { chapter_count: null, volume_count: 14, status: "Publishing" },
      "Publishing · 14 volumes",
    ],
    [
      { chapter_count: 200, volume_count: null, status: "Finished" },
      "200 chapters",
    ],
    [{ chapter_count: 1, volume_count: null, status: "Finished" }, "1 chapter"],
    [
      { chapter_count: null, volume_count: null, status: "Publishing" },
      "Publishing",
    ],
    [{ chapter_count: null, volume_count: null, status: null }, null],
  ])("%j → %j", (title, expected) => {
    expect(mangaLengthLine(title)).toBe(expected);
  });
});

describe("media mode constants", () => {
  it("accepts only the two sites as a stored mode", () => {
    expect(isMediaMode("anime")).toBe(true);
    expect(isMediaMode("manga")).toBe(true);
    expect(isMediaMode("both")).toBe(false);
    expect(isMediaMode(null)).toBe(false);
  });

  it.each([
    ["/anime/abc", true],
    ["/manga/abc", true],
    ["/series/123", true],
    ["/entry/abc", true],
    // The manual-add form only exists for anime, so it counts as one too.
    ["/anime/create", true],
    // Only anime airs, so the calendar is the anime site's alone.
    ["/calendar", true],
    // Pages that simply follow the mode stay put on a switch.
    ["/entry/create", false],
    ["/", false],
    ["/search", false],
    ["/profile/mika", false],
    ["/profile/mika/friends", false],
    ["/settings", false],
  ])("isMediumSpecificPath(%s) is %s", (path, expected) => {
    expect(isMediumSpecificPath(path)).toBe(expected);
  });
});
