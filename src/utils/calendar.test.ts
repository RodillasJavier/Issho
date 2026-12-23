/**
 * src/utils/calendar.test.ts
 *
 * Weeks and days in the viewer's timezone (DST changes included), episode
 * grouping and labels, and the season grid's sorting and filtering.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeAiringEpisode, makeCalendarMedia } from "../test/factories";
import {
  addDays,
  countdownLabel,
  episodeCount,
  episodeLabel,
  filterSeason,
  groupByDay,
  isFinale,
  nextEpisodeLabel,
  parseDayKey,
  seasonOf,
  sortSeason,
  timeZoneLabel,
  toDayKey,
  toReleases,
  weekOf,
} from "./calendar";

const HOUR = 3_600_000;

afterEach(() => vi.unstubAllEnvs());

describe("weeks and days", () => {
  it("runs Monday to Sunday, whichever day it's asked about", () => {
    for (const day of ["2026-12-21", "2026-12-23", "2026-12-27"]) {
      const week = weekOf(parseDayKey(day)!).map(toDayKey);
      expect(week[0]).toBe("2026-12-21");
      expect(week[6]).toBe("2026-12-27");
    }
  });

  it("crosses a year boundary", () => {
    const week = weekOf(parseDayKey("2027-01-01")!).map(toDayKey);
    expect(week[0]).toBe("2026-12-28");
    expect(week[6]).toBe("2027-01-03");
  });

  it.each([
    ["spring forward", "2026-03-08", 167],
    ["fall back", "2026-11-01", 169],
  ])("keeps seven whole days when clocks %s", (_name, day, hours) => {
    vi.stubEnv("TZ", "America/New_York");
    const week = weekOf(parseDayKey(day)!);
    expect(new Set(week.map(toDayKey)).size).toBe(7);
    expect(week.every((date) => date.getHours() === 0)).toBe(true);
    expect((addDays(week[0], 7).getTime() - week[0].getTime()) / HOUR).toBe(
      hours
    );
  });

  it.each([null, "", "today", "2026-2-3", "2026-02-30", "2026-13-01"])(
    "rejects %s as a day",
    (key) => expect(parseDayKey(key)).toBeNull()
  );

  it("names the timezone with the abbreviation in force that day", () => {
    vi.stubEnv("TZ", "America/New_York");
    expect(timeZoneLabel(parseDayKey("2026-12-22")!)).toBe("New York (EST)");
    expect(timeZoneLabel(parseDayKey("2026-07-01")!)).toBe("New York (EDT)");
    vi.stubEnv("TZ", "UTC");
    expect(timeZoneLabel(new Date())).toBe("UTC");
  });
});

describe("episodes", () => {
  it("files an episode under the viewer's day, not UTC's", () => {
    vi.stubEnv("TZ", "America/New_York");
    const days = groupByDay(
      toReleases([
        makeAiringEpisode("2026-12-23T04:59:00Z", { id: 1 }),
        makeAiringEpisode("2026-12-23T05:00:00Z", { id: 2 }),
      ])
    );
    expect(days.get("2026-12-22")!.map(({ media }) => media.id)).toEqual([1]);
    expect(days.get("2026-12-23")!.map(({ media }) => media.id)).toEqual([2]);
  });

  it("collapses a batch released together, but nothing else", () => {
    const at = "2026-12-23T05:00:00Z";
    const releases = toReleases([
      makeAiringEpisode(at, { id: 1, episodes: 12 }, 3),
      makeAiringEpisode(at, { id: 2 }, 1),
      makeAiringEpisode(at, { id: 1, episodes: 12 }, 1),
      makeAiringEpisode(at, { id: 1, episodes: 12 }, 2),
      makeAiringEpisode("2026-12-24T05:00:00Z", { id: 1, episodes: 12 }, 4),
    ]);
    expect(releases.map((r) => [r.media.id, episodeLabel(r)])).toEqual([
      [2, "Ep 1"],
      [1, "Ep 1–3 / 12"],
      [1, "Ep 4 / 12"],
    ]);
    expect(episodeCount(releases)).toBe(5);
  });

  it("calls the last episode a finale, except for one-offs and open runs", () => {
    const finale = (episode: number, episodes: number | null) =>
      isFinale(
        toReleases([
          makeAiringEpisode(
            "2026-12-23T05:00:00Z",
            { id: 1, episodes },
            episode
          ),
        ])[0]
      );
    expect(finale(12, 12)).toBe(true);
    expect(finale(11, 12)).toBe(false);
    expect(finale(1, 1)).toBe(false);
    expect(finale(12, null)).toBe(false);
  });

  it("counts down in minutes, rounding up, until it's out", () => {
    const now = Date.parse("2026-12-22T12:00:00Z");
    const inMs = (ms: number) => countdownLabel((now + ms) / 1000, now);
    expect(inMs(50 * HOUR)).toBe("in 2d 2h");
    expect(inMs(3 * HOUR + 5 * 60_000)).toBe("in 3h 5m");
    expect(inMs(1_000)).toBe("in 1m");
    expect(inMs(0)).toBeNull();
    expect(inMs(-HOUR)).toBeNull();
  });
});

describe("seasons", () => {
  it.each([
    ["2026-01-01", "WINTER"],
    ["2026-03-31", "WINTER"],
    ["2026-04-01", "SPRING"],
    ["2026-07-01", "SUMMER"],
    ["2026-10-01", "FALL"],
    ["2026-12-31", "FALL"],
  ])("puts %s in %s", (day, season) => {
    expect(seasonOf(parseDayKey(day)!)).toEqual({ season, year: 2026 });
  });

  const titles = [
    makeCalendarMedia({
      id: 1,
      title: { romaji: "B", english: null },
      averageScore: 70,
      trending: 5,
    }),
    makeCalendarMedia({
      id: 2,
      title: { romaji: "C", english: "A" },
      averageScore: null,
      trending: 9,
    }),
    makeCalendarMedia({
      id: 3,
      title: { romaji: "C", english: null },
      averageScore: 90,
      trending: 5,
      format: "MOVIE",
      status: "NOT_YET_RELEASED",
    }),
  ];
  const ids = (media: { id: number }[]) => media.map(({ id }) => id);

  it("sorts, breaking ties by title and leaving the unrated last", () => {
    expect(ids(sortSeason(titles, "trending"))).toEqual([2, 1, 3]);
    expect(ids(sortSeason(titles, "score"))).toEqual([3, 1, 2]);
    expect(ids(sortSeason(titles, "title"))).toEqual([2, 1, 3]);
    expect(ids(titles)).toEqual([1, 2, 3]);
  });

  it("sorts by next episode, soonest first and unscheduled last", () => {
    const airing = (id: number, airingAt: number) =>
      makeCalendarMedia({ id, nextAiringEpisode: { airingAt, episode: 2 } });
    expect(
      ids(sortSeason([...titles, airing(4, 200), airing(5, 100)], "next"))
    ).toEqual([5, 4, 2, 1, 3]);
  });

  it("filters by format and airing status together", () => {
    const filter = (format: string, airing: "all" | "airing" | "upcoming") =>
      ids(filterSeason(titles, { format, airing }));
    expect(filter("all", "all")).toEqual([1, 2, 3]);
    expect(filter("MOVIE", "all")).toEqual([3]);
    expect(filter("all", "airing")).toEqual([1, 2]);
    expect(filter("TV", "upcoming")).toEqual([]);
  });

  it("labels the next episode by weekday within a week, by date beyond", () => {
    const now = Date.parse("2026-12-22T12:00:00Z");
    const label = (airsAt: string) =>
      nextEpisodeLabel(
        makeCalendarMedia({
          id: 1,
          nextAiringEpisode: {
            airingAt: Date.parse(airsAt) / 1000,
            episode: 13,
          },
        }),
        now
      );
    expect(label("2026-12-28T23:00:00Z")).toBe("Ep 13 · Mon");
    expect(label("2026-12-29T00:00:00Z")).toBe("Ep 13 · Dec 29");
    // The cached answer went out of date: fall back to the show's status.
    expect(label("2026-12-22T11:00:00Z")).toBe("Airing");
    expect(
      nextEpisodeLabel(makeCalendarMedia({ id: 1, status: "FINISHED" }), now)
    ).toBe("Finished");
  });
});
