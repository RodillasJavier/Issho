/** src/utils/searchSuggestions.test.ts */
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeAnime, makeMedia } from "../test/factories";
import { groupAnimeByFranchise } from "./franchise";
import {
  buzzSuggestions,
  localSuggestion,
  remoteSuggestion,
  searchHref,
  splitMatch,
  type BuzzTarget,
} from "./searchSuggestions";
import type { Anime, Entry } from "../types/database.types";

describe("splitMatch", () => {
  it("splits around the first case-insensitive match, keeping original casing", () => {
    expect(splitMatch("Sakamoto Days", "SAKA")).toEqual({
      before: "",
      hit: "Saka",
      after: "moto Days",
    });
    expect(splitMatch("Frieren: Beyond", "beyond")).toEqual({
      before: "Frieren: ",
      hit: "Beyond",
      after: "",
    });
  });

  it("returns the whole title unhighlighted when it didn't match", () => {
    expect(splitMatch("Naruto", "ninja")).toEqual({
      before: "Naruto",
      hit: "",
      after: "",
    });
    expect(splitMatch("Naruto", "   ")).toEqual({
      before: "Naruto",
      hit: "",
      after: "",
    });
  });
});

describe("searchHref", () => {
  it("trims and encodes the term", () => {
    expect(searchHref("  spy x family ")).toBe("/search?q=spy+x+family");
    expect(searchHref("a&b")).toBe("/search?q=a%26b");
  });
});

describe("localSuggestion", () => {
  it("opens a multi-member franchise's series page", () => {
    const [group] = groupAnimeByFranchise([
      makeAnime({ name: "Frieren", franchise_key: 10, year: 2023 }),
      makeAnime({ name: "Frieren Season 2", franchise_key: 10, year: 2026 }),
    ]);
    const suggestion = localSuggestion(group, "watching");

    expect(suggestion.href).toBe("/series/10");
    expect(suggestion.title).toBe("Frieren");
    expect(suggestion.meta).toBe("Series · 2 entries · 2023–2026");
    expect(suggestion.status).toBe("watching");
  });

  it("opens a standalone title's anime page with format, year and episodes", () => {
    const film = makeAnime({
      name: "Your Name",
      format: "MOVIE",
      year: 2016,
      episode_count: 1,
    });
    const [group] = groupAnimeByFranchise([film]);
    const suggestion = localSuggestion(group, null);

    expect(suggestion.href).toBe(`/anime/${film.id}`);
    expect(suggestion.meta).toBe("Movie · 2016 · 1 ep");
    expect(suggestion.status).toBeNull();
  });

  it("opens a manga's own page, with year, print format and length", () => {
    const manga = makeAnime({
      name: "Solo Leveling",
      media_type: "manga",
      format: "MANGA",
      country_of_origin: "KR",
      year: 2018,
      chapter_count: 200,
    });
    const [group] = groupAnimeByFranchise([manga]);
    const suggestion = localSuggestion(group, "watching");

    expect(suggestion.href).toBe(`/manga/${manga.id}`);
    expect(suggestion.meta).toBe("2018 · Manhwa · 200 chapters");
  });
});

describe("remoteSuggestion", () => {
  it("prefers the English title and shows romaji as the alternate", () => {
    const suggestion = remoteSuggestion(
      makeMedia({
        id: 7,
        title: { english: "Spy x Family", romaji: "SPY×FAMILY", native: null },
        seasonYear: 2022,
        episodes: 12,
      })
    );

    expect(suggestion.title).toBe("Spy x Family");
    expect(suggestion.meta).toBe("TV · 2022 · 12 eps · SPY×FAMILY");
  });

  it("skips the alternate title when it's the one already shown", () => {
    const suggestion = remoteSuggestion(
      makeMedia({
        id: 8,
        title: { english: null, romaji: "Sakugan", native: null },
        startDate: { year: 2021 },
      })
    );
    expect(suggestion.title).toBe("Sakugan");
    expect(suggestion.meta).toBe("TV · 2021");
  });

  it("describes a manga hit by volumes when chapters aren't known", () => {
    const suggestion = remoteSuggestion(
      makeMedia({
        id: 9,
        type: "MANGA",
        format: "MANGA",
        title: { english: "Blue Period", romaji: "Blue Period", native: null },
        startDate: { year: 2017 },
        volumes: 15,
      })
    );
    expect(suggestion.meta).toBe("2017 · Manga · 15 volumes");
  });
});

describe("buzzSuggestions", () => {
  const NOW = Date.parse("2026-12-06T12:00:00Z");
  afterEach(() => {
    vi.useRealTimers();
  });

  const hoursAgo = (hours: number) =>
    new Date(NOW - hours * 60 * 60 * 1000).toISOString();

  const makeEntry = (
    anime: Anime,
    userId: string,
    createdAt: string
  ): Entry => ({
    id: `${anime.id}-${userId}-${createdAt}`,
    created_at: createdAt,
    content: null,
    anime_id: anime.id,
    entry_type: "status_update",
    user_id: userId,
    rating_value: null,
    status_value: "watching",
    franchise_key: null,
    anime,
    profile: {
      id: userId,
      username: userId,
    } as Entry["profile"],
  });

  const describe_ = (anime: Anime): BuzzTarget => ({
    title: anime.name,
    href: `/anime/${anime.id}`,
    coverUrl: null,
    status: null,
  });

  it("ranks by how many friends posted, then recency, ignoring the viewer and old posts", () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const frieren = makeAnime({ name: "Frieren", franchise_key: 1 });
    const frierenS2 = makeAnime({ name: "Frieren S2", franchise_key: 1 });
    const dandadan = makeAnime({ name: "Dandadan" });
    const naruto = makeAnime({ name: "Naruto" });
    const old = makeAnime({ name: "Old" });

    const rows = buzzSuggestions(
      [
        makeEntry(dandadan, "fepava", hoursAgo(1)),
        // Two friends on two seasons of one franchise: one row, ranked first.
        makeEntry(frieren, "fepava", hoursAgo(30)),
        makeEntry(frierenS2, "kuro", hoursAgo(5)),
        // The viewer's own post doesn't make it "buzzing".
        makeEntry(naruto, "me", hoursAgo(1)),
        makeEntry(old, "kuro", hoursAgo(24 * 20)),
      ],
      "me",
      describe_
    );

    expect(rows.map((row) => row.title)).toEqual(["Frieren S2", "Dandadan"]);
    expect(rows[0].meta).toBe("2 friends posted about it");
    expect(rows[1].meta).toBe("fepava posted about it 1h ago");
  });
});
