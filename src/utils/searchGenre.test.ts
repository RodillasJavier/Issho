/** src/utils/searchGenre.test.ts */
import { describe, expect, it } from "vitest";
import { makeAnime, makeMedia } from "../test/factories";
import { groupAnimeByFranchise } from "./franchise";
import { localResultsInGenre, remoteResultsInGenre } from "./searchGenre";
import type { LocalSearchResult } from "../hooks/useAnimeSearch";

describe("localResultsInGenre", () => {
  const s1 = makeAnime({
    name: "Show",
    franchise_key: 1,
    year: 2020,
    genres: "Action, Comedy",
  });
  const s2 = makeAnime({
    name: "Show Season 2",
    franchise_key: 1,
    year: 2022,
    genres: "Action, Drama",
  });
  const film = makeAnime({ name: "Film", genres: "Romance" });
  const [series, standalone] = groupAnimeByFranchise([s1, s2, film]);
  const results: LocalSearchResult[] = [
    { group: series, matched: [s1, s2] },
    { group: standalone, matched: [film] },
  ];

  it("keeps a series with only its matched seasons in the genre", () => {
    expect(localResultsInGenre(results, "Comedy")).toEqual([
      { group: series, matched: [s1] },
    ]);
  });

  it("drops results with no member in the genre", () => {
    expect(localResultsInGenre(results, "Romance")).toEqual([
      { group: standalone, matched: [film] },
    ]);
    expect(localResultsInGenre(results, "Horror")).toEqual([]);
  });

  it("matches whole genre names, not substrings", () => {
    expect(localResultsInGenre(results, "Act")).toEqual([]);
  });
});

describe("remoteResultsInGenre", () => {
  it("goes by AniList's own genre list", () => {
    const comedy = makeMedia({ id: 1, genres: ["Comedy"] });
    const drama = makeMedia({ id: 2, genres: ["Drama"] });
    expect(remoteResultsInGenre([comedy, drama], "Comedy")).toEqual([comedy]);
  });
});
