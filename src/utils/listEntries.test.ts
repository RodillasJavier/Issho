/**
 * src/utils/listEntries.test.ts
 *
 * The profile page renders exactly what buildProfileListCards returns, so the
 * `isFranchise` predicate here decides whether a user sees "one show" or "a
 * series" — and it fans out into nearly every other field on the card.
 */
import { describe, expect, it } from "vitest";
import {
  makeAnime,
  makeAnimeListEntry,
  makeFranchise,
  makeFranchiseListEntry,
} from "../test/factories";
import type { AnimeStatus } from "../types/database.types";
import type { ListView } from "../constants/listView";
import {
  buildProfileListCards,
  cardMatchesSearch,
  cardsForView,
  deriveSeriesStatus,
  seriesFranchiseKeys,
  listEntriesForMedia,
} from "./listEntries";

const ALL_STATUSES: AnimeStatus[] = [
  "not_started",
  "watching",
  "completed",
  "dropped",
];

describe("deriveSeriesStatus", () => {
  it.each([
    { statuses: [], expected: "not_started", why: "nothing tracked" },
    { statuses: ["watching"], expected: "watching", why: "mid-way" },
    { statuses: ["not_started"], expected: "not_started", why: "untouched" },
    { statuses: ["dropped"], expected: "dropped", why: "abandoned" },
    {
      statuses: ["dropped", "dropped"],
      expected: "dropped",
      why: "every season dropped",
    },
    {
      statuses: ["dropped", "not_started"],
      expected: "not_started",
      why: "not uniformly dropped",
    },
    {
      statuses: ["completed", "not_started"],
      expected: "watching",
      why: "partway through the series",
    },
  ] satisfies {
    statuses: AnimeStatus[];
    expected: AnimeStatus;
    why: string;
  }[])("$why -> $expected", ({ statuses, expected }) => {
    expect(deriveSeriesStatus(statuses)).toBe(expected);
  });

  // The load-bearing rule: finishing every season you track says nothing about
  // whether the show itself is over, so this must never assert "completed".
  it("never infers completed, whatever the seasons say", () => {
    const combos: AnimeStatus[][] = [
      ["completed"],
      ["completed", "completed"],
      ["completed", "completed", "completed"],
      ...ALL_STATUSES.map((s): AnimeStatus[] => ["completed", s]),
    ];

    for (const statuses of combos) {
      expect(deriveSeriesStatus(statuses)).not.toBe("completed");
    }
  });

  it("caps an all-completed series at watching", () => {
    expect(deriveSeriesStatus(["completed", "completed"])).toBe("watching");
  });
});

describe("buildProfileListCards — the isFranchise predicate", () => {
  const seasonOf = (key: number | null, overrides = {}) =>
    makeAnimeListEntry({
      anime: makeAnime({
        franchise_key: key,
        franchise_title: key != null ? "The Series" : null,
        name: "Season One",
        anilist_id: 1,
      }),
      ...overrides,
    });

  it("treats a lone season with no series row as a standalone show", () => {
    const [card] = buildProfileListCards([seasonOf(10)]);

    expect(card.isFranchise).toBe(false);
    expect(card.title).toBe("Season One");
    expect(card.animeId).not.toBeNull();
  });

  it("treats two seasons of one franchise as a series", () => {
    const cards = buildProfileListCards([
      seasonOf(10),
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 10,
          franchise_title: "The Series",
          name: "Season Two",
          anilist_id: 2,
        }),
      }),
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0].isFranchise).toBe(true);
    expect(cards[0].animeId).toBeNull();
  });

  it("treats a single season as a series once a series row exists", () => {
    const [card] = buildProfileListCards([
      seasonOf(10),
      makeFranchiseListEntry({ franchise_key: 10, status: "completed" }),
    ]);

    expect(card.isFranchise).toBe(true);
    expect(card.status).toBe("completed");
  });

  it("stays standalone when the anime has no franchise key at all", () => {
    const [card] = buildProfileListCards([
      seasonOf(null),
      seasonOf(null, {
        anime: makeAnime({ franchise_key: null, name: "Other" }),
      }),
    ]);

    expect(card.isFranchise).toBe(false);
  });
});

describe("buildProfileListCards — field derivation", () => {
  const twoSeasons = () => [
    makeAnimeListEntry({
      status: "completed",
      score: 90,
      review: "season one notes",
      updated_at: "2026-01-01T00:00:00.000Z",
      anime: makeAnime({
        franchise_key: 10,
        franchise_title: "The Series",
        anilist_id: 10,
        name: "Season One",
        cover_image_url: "root.jpg",
        year: 2013,
        episode_count: 25,
        genres: "Action, Drama",
      }),
    }),
    makeAnimeListEntry({
      status: "watching",
      score: 70,
      updated_at: "2026-03-01T00:00:00.000Z",
      anime: makeAnime({
        franchise_key: 10,
        franchise_title: "The Series",
        anilist_id: 11,
        name: "Season Two",
        cover_image_url: "s2.jpg",
        year: 2016,
      }),
    }),
  ];

  it("derives status for a series but never a rating", () => {
    // The documented asymmetry: an inferred "watching" is a reasonable
    // summary, an inferred score is a claim the user never made.
    const [card] = buildProfileListCards(twoSeasons());

    expect(card.status).toBe("watching");
    expect(card.score).toBeNull();
    expect(card.review).toBeNull();
  });

  it("lets the series row override the derived status and supply a rating", () => {
    const [card] = buildProfileListCards([
      ...twoSeasons(),
      makeFranchiseListEntry({
        franchise_key: 10,
        status: "dropped",
        score: 40,
        review: "series notes",
        updated_at: "2026-06-01T00:00:00.000Z",
      }),
    ]);

    expect(card.status).toBe("dropped");
    expect(card.score).toBe(40);
    expect(card.review).toBe("series notes");
    expect(card.updatedAt).toBe("2026-06-01T00:00:00.000Z");
  });

  it("uses the newest season timestamp for a series with no series row", () => {
    const [card] = buildProfileListCards(twoSeasons());
    expect(card.updatedAt).toBe("2026-03-01T00:00:00.000Z");
  });

  it("takes cover art from the lead season", () => {
    const [card] = buildProfileListCards(twoSeasons());
    expect(card.coverUrl).toBe("root.jpg");
  });

  it("is named and depicted by the series, not the seasons that are listed", () => {
    // Only seasons 2 and 3 are in the list, so nothing in it says what the
    // show itself is called.
    const later = [2, 3].map((n) =>
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 10,
          name: `Season ${n}`,
          year: 2013 + n,
          cover_image_url: `s${n}.jpg`,
        }),
      })
    );
    const [card] = buildProfileListCards(later, [
      makeFranchise({
        anilist_root_id: 10,
        display_title: "The Show",
        cover_image_url: "s1.jpg",
      }),
    ]);
    expect(card.title).toBe("The Show");
    expect(card.coverUrl).toBe("s1.jpg");

    // Until that metadata loads, the listed seasons are the best guess.
    const [pending] = buildProfileListCards(later);
    expect(pending.title).toBe("Season 2");
    expect(pending.coverUrl).toBe("s2.jpg");
  });

  it("keeps a lone season under its own name", () => {
    const [card] = buildProfileListCards(
      [
        makeAnimeListEntry({
          anime: makeAnime({ franchise_key: 10, name: "Season 2" }),
        }),
      ],
      [makeFranchise({ anilist_root_id: 10, display_title: "The Show" })]
    );
    expect(card.title).toBe("Season 2");
  });

  it("suppresses per-show fields on a series card", () => {
    const [card] = buildProfileListCards(twoSeasons());

    expect(card.lengthLabel).toBeNull();
    expect(card.genres).toBeNull();
    expect(card.animeId).toBeNull();
  });

  it("keeps per-show fields on a standalone card", () => {
    const [card] = buildProfileListCards([
      makeAnimeListEntry({
        status: "watching",
        score: 80,
        review: "notes",
        anime: makeAnime({
          name: "Solo Movie",
          episode_count: 1,
          genres: "Drama",
          cover_image_url: "solo.jpg",
          year: 2020,
        }),
      }),
    ]);

    expect(card.lengthLabel).toBe("1 ep");
    expect(card.media).toBe("anime");
    expect(card.genres).toBe("Drama");
    expect(card.score).toBe(80);
    expect(card.review).toBe("notes");
    expect(card.coverUrl).toBe("solo.jpg");
    expect(card.years).toEqual([2020]);
  });
});

describe("buildProfileListCards — series tracked with no seasons", () => {
  it("renders a card from the franchises view", () => {
    const [card] = buildProfileListCards(
      [makeFranchiseListEntry({ franchise_key: 42, status: "watching" })],
      [
        makeFranchise({
          anilist_root_id: 42,
          title: "Root OVA",
          display_title: "The Real Title",
          cover_image_url: "art.jpg",
          first_year: 2013,
          last_year: 2023,
        }),
      ]
    );

    expect(card.isFranchise).toBe(true);
    expect(card.title).toBe("The Real Title");
    expect(card.coverUrl).toBe("art.jpg");
    expect(card.years).toEqual([2013, 2023]);
    expect(card.seasons).toEqual([]);
  });

  it("falls back to the root title, then a placeholder", () => {
    const [withRoot] = buildProfileListCards(
      [makeFranchiseListEntry({ franchise_key: 42 })],
      [makeFranchise({ anilist_root_id: 42, display_title: null })]
    );
    expect(withRoot.title).toBe("Franchise 42");

    const [unknown] = buildProfileListCards([
      makeFranchiseListEntry({ franchise_key: 99 }),
    ]);
    expect(unknown.title).toBe("Unknown Series");
  });

  it("does not double-count a series that also has seasons listed", () => {
    const cards = buildProfileListCards([
      makeAnimeListEntry({
        anime: makeAnime({ franchise_key: 42, anilist_id: 1 }),
      }),
      makeFranchiseListEntry({ franchise_key: 42 }),
    ]);

    expect(cards).toHaveLength(1);
  });
});

describe("seriesFranchiseKeys", () => {
  it("lists each series once, in an order an edit can't change", () => {
    const season = (key: number | null) =>
      makeAnimeListEntry({ anime: makeAnime({ franchise_key: key }) });
    const entries = [
      season(30),
      makeFranchiseListEntry({ franchise_key: 4 }),
      season(30),
      season(null),
      makeFranchiseListEntry({ franchise_key: 30 }),
      season(200),
    ];

    // 200 has one season and no series row: a standalone show, not a series.
    expect(seriesFranchiseKeys(entries)).toEqual([4, 30]);
    expect(seriesFranchiseKeys(entries.reverse())).toEqual([4, 30]);
  });
});

describe("cardsForView", () => {
  // Dragon Ball tracked as a series still "watching", with GT dropped — the
  // case from #50, where GT was invisible under the Dropped filter.
  const dragonBall = (name: string, anilistId: number, status: AnimeStatus) =>
    makeAnimeListEntry({
      status,
      anime: makeAnime({
        franchise_key: 500,
        franchise_title: "Dragon Ball",
        name,
        anilist_id: anilistId,
        year: 1986 + anilistId,
      }),
    });

  const entries = () => [
    dragonBall("Dragon Ball", 1, "completed"),
    dragonBall("Dragon Ball GT", 2, "dropped"),
    makeFranchiseListEntry({ franchise_key: 500, status: "watching" }),
    makeAnimeListEntry({
      status: "completed",
      anime: makeAnime({
        franchise_key: null,
        name: "Your Name.",
        anilist_id: 9,
      }),
    }),
    // Series-only: tracked as a whole, no seasons in the list.
    makeFranchiseListEntry({ franchise_key: 700, status: "not_started" }),
  ];

  const cards = () =>
    buildProfileListCards(entries(), [
      makeFranchise({ anilist_root_id: 700, display_title: "Attack on Titan" }),
    ]);

  const titles = (list: { title: string }[]) => list.map((c) => c.title);

  it("returns the series cards untouched for the series view", () => {
    const input = cards();
    expect(cardsForView(input, "series")).toBe(input);
  });

  it("splits series into seasons, keeps standalone shows, drops series-only rows", () => {
    expect(titles(cardsForView(cards(), "seasons"))).toEqual([
      "Dragon Ball",
      "Dragon Ball GT",
      "Your Name.",
    ]);
  });

  it("shows each series followed by its seasons, standalone shows once", () => {
    const all = cardsForView(cards(), "all");
    expect(all.map((c) => [c.title, c.isFranchise])).toEqual([
      ["Dragon Ball", true],
      ["Dragon Ball", false],
      ["Dragon Ball GT", false],
      ["Your Name.", false],
      ["Attack on Titan", true],
    ]);
    expect(new Set(all.map((c) => c.groupKey)).size).toBe(all.length);
  });

  it("gives a season card the season's own status, not the series'", () => {
    const dropped = (view: ListView) =>
      titles(cardsForView(cards(), view).filter((c) => c.status === "dropped"));

    expect(dropped("series")).toEqual([]);
    expect(dropped("seasons")).toEqual(["Dragon Ball GT"]);
    expect(dropped("all")).toEqual(["Dragon Ball GT"]);
  });

  it("makes season cards edit and link to the season itself", () => {
    const gt = cardsForView(cards(), "seasons")[1];
    expect(gt.isFranchise).toBe(false);
    expect(gt.franchiseEntry).toBeNull();
    expect(gt.animeId).toBe(gt.seasons[0].anime_id);
    expect(gt.seasons).toHaveLength(1);
  });

  it("sets seriesTitle only on cards split out of a series", () => {
    const all = cardsForView(cards(), "all");
    expect(all.map((c) => c.seriesTitle)).toEqual([
      null,
      "Dragon Ball",
      "Dragon Ball",
      null,
      null,
    ]);
  });
});

describe("cardMatchesSearch", () => {
  // One Piece tracked season-by-season: a film whose own name never says
  // "One Piece", alongside the TV series that does.
  const onePiece = () =>
    buildProfileListCards([
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 21,
          franchise_title: "ONE PIECE",
          name: "ONE PIECE",
          anilist_id: 21,
          year: 1999,
        }),
      }),
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 21,
          franchise_title: "ONE PIECE",
          name: "MONSTERS: 103 Mercies Dragon Damnation",
          name_japanese: "MONSTERS 一百三情飛龍侍極",
          anilist_id: 167404,
          year: 2024,
        }),
      }),
    ]);

  const matching = (view: ListView, search: string) =>
    cardsForView(onePiece(), view)
      .filter((card) => cardMatchesSearch(card, search))
      .map((card) => card.title);

  it("finds a season card by the series it belongs to", () => {
    expect(matching("seasons", "one piece")).toEqual([
      "ONE PIECE",
      "MONSTERS: 103 Mercies Dragon Damnation",
    ]);
  });

  it("finds a series card by any of its seasons", () => {
    expect(matching("series", "damnation")).toEqual(["ONE PIECE"]);
  });

  it("matches Japanese season names", () => {
    expect(matching("seasons", "飛龍")).toEqual([
      "MONSTERS: 103 Mercies Dragon Damnation",
    ]);
  });

  it("finds a season tracked alone by its franchise's title", () => {
    // No series row and nothing else of the franchise listed, so the card is
    // never split and carries no seriesTitle — only franchise_title links it.
    const [film] = buildProfileListCards([
      makeAnimeListEntry({
        anime: makeAnime({
          franchise_key: 21,
          franchise_title: "ONE PIECE",
          name: "One Piece Film: Red",
          anilist_id: 141902,
        }),
      }),
    ]);
    expect(film.seriesTitle).toBeNull();
    expect(cardMatchesSearch(film, "one piece")).toBe(true);
    expect(
      cardMatchesSearch(
        { ...film, title: "Film: Red", seasons: [] },
        "one piece"
      )
    ).toBe(false);
  });

  it("matches everything on an empty search and nothing on a miss", () => {
    expect(matching("all", "")).toHaveLength(3);
    expect(matching("all", "naruto")).toEqual([]);
  });
});

describe("listEntriesForMedia", () => {
  const animeSeason = makeAnimeListEntry({
    anime: makeAnime({ name: "Frieren", franchise_key: 10 }),
  });
  const mangaTitle = makeAnimeListEntry({
    anime: makeAnime({
      name: "Vagabond",
      media_type: "manga",
      chapter_count: 327,
    }),
  });
  const oneShot = makeAnimeListEntry({
    anime: makeAnime({
      name: "Look Back",
      media_type: "manga",
      format: "ONE_SHOT",
      chapter_count: 1,
    }),
  });
  const seriesRow = makeFranchiseListEntry({ franchise_key: 10 });
  // The join can come back empty; the column's own default is anime.
  const unjoined = makeAnimeListEntry({ anime: undefined });
  const all = [animeSeason, mangaTitle, oneShot, seriesRow, unjoined];

  it("keeps anime titles, unjoined rows and series rows on the anime site", () => {
    expect(listEntriesForMedia(all, "anime")).toEqual([
      animeSeason,
      seriesRow,
      unjoined,
    ]);
  });

  it("keeps only manga titles on the manga site — never a series row", () => {
    expect(listEntriesForMedia(all, "manga")).toEqual([mangaTitle, oneShot]);
  });

  it("builds flat manga cards that say their length in chapters", () => {
    const cards = buildProfileListCards(listEntriesForMedia(all, "manga"));

    expect(cards.map((card) => card.isFranchise)).toEqual([false, false]);
    expect(cards.map((card) => card.media)).toEqual(["manga", "manga"]);
    expect(cards.map((card) => card.lengthLabel)).toEqual([
      "327 ch",
      "One-shot",
    ]);
  });

  it("leaves nothing for the franchises view to fetch on the manga site", () => {
    const orphanSeries = makeFranchiseListEntry({ franchise_key: 99 });

    expect(
      seriesFranchiseKeys(
        listEntriesForMedia([mangaTitle, orphanSeries], "manga")
      )
    ).toEqual([]);
  });
});
