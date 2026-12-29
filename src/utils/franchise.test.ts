/** src/utils/franchise.test.ts */
import { describe, expect, it } from "vitest";
import { makeAnime, makeAnimeListEntry } from "../test/factories";
import {
  franchiseDisplayTitle,
  franchiseHero,
  franchiseLeadMember,
  groupAnimeByFranchise,
  groupUserEntriesByFranchise,
  yearRangeLabel,
} from "./franchise";

describe("franchiseDisplayTitle", () => {
  it("prefers the earliest main season over the chain root", () => {
    // The root is often an OVA — a stable key but a poor headline.
    const title = franchiseDisplayTitle([
      makeAnime({ name: "No Regrets", format: "OVA" }),
      makeAnime({ name: "Attack on Titan", format: "TV" }),
    ]);

    expect(title).toBe("Attack on Titan");
  });

  it("falls back to the first member when none is TV", () => {
    expect(
      franchiseDisplayTitle([
        makeAnime({ name: "The Movie", format: "MOVIE" }),
        makeAnime({ name: "The Special", format: "SPECIAL" }),
      ])
    ).toBe("The Movie");
  });

  it("skips missing members and returns null when none remain", () => {
    expect(
      franchiseDisplayTitle([undefined, makeAnime({ name: "Real" })])
    ).toBe("Real");
    expect(franchiseDisplayTitle([undefined, undefined])).toBeNull();
    expect(franchiseDisplayTitle([])).toBeNull();
  });
});

describe("franchiseLeadMember", () => {
  const nameOfLead = (members: Parameters<typeof franchiseLeadMember>[0]) =>
    franchiseLeadMember(members)?.name;

  it("counts a streaming-first season as a main season", () => {
    // SAKAMOTO DAYS: season one streamed (ONA), a later one airs on TV.
    expect(
      nameOfLead([
        makeAnime({ name: "Season 2", format: "TV", year: 2027 }),
        makeAnime({ name: "Season 1", format: "ONA", year: 2025 }),
      ])
    ).toBe("Season 1");
  });

  it("counts a short-episode season as a main season", () => {
    // Saiki K.: season one is TV_SHORT, season two is TV.
    expect(
      nameOfLead([
        makeAnime({ name: "Season 2", format: "TV", year: 2018 }),
        makeAnime({ name: "Season 1", format: "TV_SHORT", year: 2016 }),
      ])
    ).toBe("Season 1");
  });

  it("isn't swayed by the chain root", () => {
    // ONE PIECE: AniList's chain starts at a 2024 ONA one-shot.
    expect(
      nameOfLead([
        makeAnime({
          name: "MONSTERS",
          format: "ONA",
          year: 2024,
          anilist_id: 167404,
          franchise_key: 167404,
        }),
        makeAnime({
          name: "ONE PIECE",
          format: "TV",
          year: 1999,
          anilist_id: 21,
          franchise_key: 167404,
        }),
      ])
    ).toBe("ONE PIECE");
  });

  it("passes over an earlier film or OVA", () => {
    expect(
      nameOfLead([
        makeAnime({ name: "Pilot OVA", format: "OVA", year: 2010 }),
        makeAnime({ name: "The Show", format: "TV", year: 2013 }),
      ])
    ).toBe("The Show");
  });

  it("falls back to the earliest member when there is no main season", () => {
    expect(
      nameOfLead([
        makeAnime({ name: "Second Film", format: "MOVIE", year: 2020 }),
        makeAnime({ name: "First Film", format: "MOVIE", year: 2018 }),
        makeAnime({ name: "Unknown", format: null, year: 2019 }),
      ])
    ).toBe("First Film");
  });

  it("prefers the shorter name within a year, and a known year over none", () => {
    expect(
      nameOfLead([
        makeAnime({ name: "Show", format: "TV", year: null }),
        makeAnime({ name: "Show Part 2", format: "TV", year: 2025 }),
        makeAnime({ name: "The Show", format: "TV", year: 2025 }),
      ])
    ).toBe("The Show");
  });

  it("prefers the TV season to a same-year promo short", () => {
    // The Apothecary Diaries: its ONA short has the shorter name.
    expect(
      nameOfLead([
        makeAnime({ name: "Short", format: "ONA", year: 2023 }),
        makeAnime({ name: "The Actual Show", format: "TV", year: 2023 }),
      ])
    ).toBe("The Actual Show");
  });

  it("leaves the caller's array in its own order", () => {
    const members = [
      makeAnime({ name: "B", format: "MOVIE" }),
      makeAnime({ name: "A", format: "TV" }),
    ];
    franchiseLeadMember(members);
    expect(members.map((member) => member.name)).toEqual(["B", "A"]);
  });

  it("returns undefined for an empty member list", () => {
    expect(franchiseLeadMember([])).toBeUndefined();
  });
});

describe("franchiseHero", () => {
  const lead = { name: "Season 1", format: "TV", year: 2013 };
  const film = {
    name: "Prequel",
    format: "MOVIE",
    year: 2010,
    description: "The film.",
    banner_image_url: "film-banner.jpg",
    cover_image_url: "film-cover.jpg",
  };
  const sequel = {
    name: "Season 2",
    format: "TV",
    year: 2016,
    description: "Season two.",
    banner_image_url: "s2-banner.jpg",
  };

  it("describes and depicts the series by its lead season", () => {
    expect(
      franchiseHero([
        makeAnime(film),
        makeAnime({
          ...lead,
          description: "Season one.",
          banner_image_url: "s1-banner.jpg",
        }),
      ])
    ).toMatchObject({ description: "Season one.", bannerUrl: "s1-banner.jpg" });
  });

  it("fills each gap from the next main season before any film", () => {
    // Season two has no cover either, so only that comes from the film.
    expect(
      franchiseHero([makeAnime(film), makeAnime(sequel), makeAnime(lead)])
    ).toEqual({
      description: "Season two.",
      bannerUrl: "s2-banner.jpg",
      coverUrl: "film-cover.jpg",
    });
  });

  it("uses the lead's cover when no member has a banner", () => {
    expect(
      franchiseHero([
        makeAnime({ ...film, banner_image_url: null }),
        makeAnime({ ...lead, cover_image_url: "s1-cover.jpg" }),
      ]).bannerUrl
    ).toBe("s1-cover.jpg");
  });

  it("has nothing to say about an empty series", () => {
    expect(franchiseHero([])).toEqual({
      description: null,
      coverUrl: null,
      bannerUrl: null,
    });
  });
});

describe("yearRangeLabel", () => {
  it("renders a single year alone", () => {
    expect(yearRangeLabel([2013])).toBe("2013");
    expect(yearRangeLabel([2013, 2013])).toBe("2013");
  });

  it("renders a span with an en dash", () => {
    // U+2013, not a hyphen — pinned because it's invisible in review.
    expect(yearRangeLabel([2016, 2013, 2023])).toBe("2013–2023");
  });

  it("returns null with no known years", () => {
    expect(yearRangeLabel([])).toBeNull();
  });
});

describe("groupAnimeByFranchise", () => {
  it("groups members sharing a franchise key", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({ franchise_key: 10, anilist_id: 1, name: "S1", year: 2013 }),
      makeAnime({ franchise_key: 10, anilist_id: 2, name: "S2", year: 2016 }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].groupKey).toBe("f:10");
    expect(groups[0].franchiseKey).toBe(10);
    expect(groups[0].members).toHaveLength(2);
  });

  it("keys on anilist_id when there is no franchise key", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({ franchise_key: null, anilist_id: 55 }),
    ]);

    expect(groups[0].groupKey).toBe("a:55");
    expect(groups[0].franchiseKey).toBeNull();
  });

  it("falls back to the row uuid for legacy rows with neither", () => {
    const legacy = makeAnime({ franchise_key: null, anilist_id: null });
    const groups = groupAnimeByFranchise([legacy]);

    expect(groups[0].groupKey).toBe(legacy.id);
  });

  it("keeps unrelated rows as separate singleton groups", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({ franchise_key: null, anilist_id: 1 }),
      makeAnime({ franchise_key: null, anilist_id: 2 }),
    ]);

    expect(groups).toHaveLength(2);
  });

  it("preserves first-appearance order across groups", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({ franchise_key: 20, anilist_id: 1 }),
      makeAnime({ franchise_key: 10, anilist_id: 2 }),
      makeAnime({ franchise_key: 20, anilist_id: 3 }),
    ]);

    expect(groups.map((g) => g.groupKey)).toEqual(["f:20", "f:10"]);
  });

  it("sorts members by year within a group", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({ franchise_key: 10, anilist_id: 3, name: "C", year: 2020 }),
      makeAnime({ franchise_key: 10, anilist_id: 1, name: "A", year: 2013 }),
      makeAnime({ franchise_key: 10, anilist_id: 2, name: "B", year: 2016 }),
    ]);

    expect(groups[0].members.map((m) => m.name)).toEqual(["A", "B", "C"]);
  });

  it("sorts year-less members last via the 9999 sentinel", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({
        franchise_key: 10,
        anilist_id: 1,
        name: "Undated",
        year: null,
      }),
      makeAnime({
        franchise_key: 10,
        anilist_id: 2,
        name: "Dated",
        year: 2013,
      }),
    ]);

    expect(groups[0].members.map((m) => m.name)).toEqual(["Dated", "Undated"]);
  });

  it("breaks a year tie by name length, then alphabetically", () => {
    const groups = groupAnimeByFranchise([
      makeAnime({
        franchise_key: 10,
        anilist_id: 1,
        name: "Long Title",
        year: 2013,
      }),
      makeAnime({
        franchise_key: 10,
        anilist_id: 2,
        name: "Short",
        year: 2013,
      }),
      makeAnime({
        franchise_key: 10,
        anilist_id: 3,
        name: "Shore",
        year: 2013,
      }),
    ]);

    expect(groups[0].members.map((m) => m.name)).toEqual([
      "Shore",
      "Short",
      "Long Title",
    ]);
  });
});

describe("groupUserEntriesByFranchise", () => {
  it("groups a user's seasons and titles the group by its earliest main season", () => {
    const groups = groupUserEntriesByFranchise([
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 10,
          anilist_id: 2,
          name: "Season Two",
          year: 2016,
        }),
      }),
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 10,
          anilist_id: 1,
          name: "Season One",
          year: 2013,
        }),
      }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBe("Season One");
    expect(groups[0].entries).toHaveLength(2);
  });

  it("keys an entry with no joined anime on its anime_id", () => {
    const entry = makeAnimeListEntry({ anime: undefined });
    const groups = groupUserEntriesByFranchise([entry]);

    expect(groups[0].groupKey).toBe(entry.anime_id);
    expect(groups[0].franchiseKey).toBeNull();
    expect(groups[0].title).toBe("Unknown Anime");
  });

  it("keeps the stored franchise title when no member supplies a better one", () => {
    const groups = groupUserEntriesByFranchise([
      makeAnimeListEntry({ anime: undefined }),
    ]);

    // franchiseDisplayTitle returns null here, so the fallback title stands.
    expect(groups[0].title).toBe("Unknown Anime");
  });
});
