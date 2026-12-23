/**
 * src/utils/helpMeRate.test.ts
 *
 * Two halves: what a set of answers is worth (suggestRating), and which
 * questions get asked to collect them (nextComparison), driven end to end by
 * a simulated user who knows their true score.
 */
import { describe, expect, it } from "vitest";
import {
  makeAnime,
  makeAnimeListEntry,
  makeFranchise,
  makeFranchiseListEntry,
} from "../test/factories";
import { buildProfileListCards, cardsForView } from "./listEntries";
import {
  INITIAL_HELP_ME_RATE_STATE,
  applyAnswer,
  canHelpRate,
  genreKind,
  nextComparison,
  suggestRating,
  tieBounds,
  toRateTarget,
  toRatedComparisons,
} from "./helpMeRate";
import type {
  ComparisonAnswer,
  HelpMeRateState,
  RatedComparison,
} from "./helpMeRate";

const TARGET_GENRES = ["Action", "Fantasy"];
const SIMILAR = ["Action"];
const DIFFERENT = ["Romance"];

const rated = (
  rating: number,
  overrides: Partial<RatedComparison> = {}
): RatedComparison => {
  const key = overrides.key ?? `r${rating}`;
  return {
    key,
    title: key,
    isSeries: false,
    coverUrl: null,
    years: [],
    genres: SIMILAR,
    rating,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
};

/** Two similar and two different anime at every score. */
const FULL_POOL = Array.from({ length: 10 }, (_, i) => i + 1).flatMap((score) =>
  [SIMILAR, SIMILAR, DIFFERENT, DIFFERENT].map((genres, i) =>
    rated(score, { key: `r${score}-${i}`, genres })
  )
);

const stateOf = (
  ...answers: [ComparisonAnswer, number][]
): HelpMeRateState => ({
  answered: answers.map(([answer, rating], i) => ({
    answer,
    comparison: rated(rating, { key: `q${i}` }),
  })),
  skipped: [],
});

/** Answers as someone would whose real score is `truth`. */
const honest =
  (truth: number) =>
  ({ rating }: RatedComparison): ComparisonAnswer =>
    truth > rating ? "more" : truth < rating ? "less" : "same";

const run = (
  pool: RatedComparison[],
  answer: (comparison: RatedComparison) => ComparisonAnswer | "skip",
  targetGenres = TARGET_GENRES
) => {
  let state = INITIAL_HELP_ME_RATE_STATE;
  // Bounded so a selector that never finishes fails instead of hanging.
  for (let turn = 0; turn <= pool.length; turn += 1) {
    const next = nextComparison(state, pool, targetGenres);
    if (!next) return { state, suggestion: suggestRating(state) };
    state = applyAnswer(state, next, answer(next));
  }
  throw new Error("never finished");
};

const kindsAsked = (state: HelpMeRateState, count = Infinity) =>
  state.answered
    .slice(0, count)
    .map(({ comparison }) => genreKind(comparison.genres, TARGET_GENRES));

describe("suggestRating", () => {
  it.each<{
    why: string;
    answers: [ComparisonAnswer, number][];
    scores: number[];
  }>([
    {
      why: "a single score fits every answer",
      answers: [
        ["more", 6],
        ["less", 8],
        ["same", 7],
        ["less", 8],
      ],
      scores: [7],
    },
    {
      why: "neighbouring bounds offer both",
      answers: [
        ["more", 6],
        ["more", 7],
        ["less", 8],
      ],
      scores: [7, 8],
    },
    {
      why: "the same tie at the very top is still a tie",
      answers: [
        ["more", 9],
        ["less", 10],
      ],
      scores: [9, 10],
    },
    {
      why: "repeating an answer at a score confirms the tie, not one side",
      answers: [
        ["more", 6],
        ["less", 9],
        ["more", 7],
        ["less", 8],
        ["more", 7],
      ],
      scores: [7, 8],
    },
    {
      why: "a different answer at a tied score breaks it",
      answers: [
        ["more", 7],
        ["less", 8],
        ["same", 8],
      ],
      scores: [8],
    },
    {
      why: "the majority carries a score that drew mixed answers",
      answers: [
        ["more", 7],
        ["less", 7],
        ["more", 7],
      ],
      scores: [8],
    },
    {
      why: "'less' at the lower tied score settles on the lower one",
      answers: [
        ["less", 8],
        ["more", 7],
        ["more", 7],
        ["less", 8],
        ["less", 7],
      ],
      scores: [7],
    },
    {
      why: "'more' at the higher tied score settles on the higher one",
      answers: [
        ["more", 7],
        ["less", 8],
        ["more", 7],
        ["less", 8],
        ["more", 8],
      ],
      scores: [8],
    },
    {
      why: "contradicting answers settle in between",
      answers: [
        ["more", 5],
        ["same", 7],
        ["more", 7],
        ["more", 7],
        ["more", 8],
      ],
      scores: [7, 8],
    },
    {
      why: "better than everything goes one above the highest",
      answers: [
        ["more", 4],
        ["more", 6],
        ["more", 5],
      ],
      scores: [7],
    },
    {
      why: "worse than everything goes one below the lowest",
      answers: [
        ["less", 8],
        ["less", 5],
        ["less", 6],
      ],
      scores: [4],
    },
    {
      why: "better than a 10 is capped",
      answers: [
        ["more", 8],
        ["more", 10],
      ],
      scores: [10],
    },
    {
      why: "worse than a 1 is floored",
      answers: [
        ["less", 3],
        ["less", 1],
      ],
      scores: [1],
    },
    {
      why: "a wide gap lands in the middle",
      answers: [
        ["more", 3],
        ["less", 9],
      ],
      scores: [6],
    },
    {
      why: "an outlier doesn't drag two matching answers away",
      answers: [
        ["same", 9],
        ["same", 4],
        ["same", 9],
      ],
      scores: [9],
    },
    {
      why: "level with two neighbouring scores offers both",
      answers: [
        ["same", 9],
        ["same", 10],
      ],
      scores: [9, 10],
    },
  ])("$why", ({ answers, scores }) => {
    expect(suggestRating(stateOf(...answers))?.scores).toEqual(scores);
  });

  it("is rough below three answers, and only then", () => {
    expect(suggestRating(stateOf(["more", 5], ["less", 7]))?.rough).toBe(true);
    expect(
      suggestRating(stateOf(["more", 5], ["less", 7], ["same", 6]))?.rough
    ).toBe(false);
  });

  it("never moves up on 'less', or down on 'more'", () => {
    // Every four answers over a few scores, then one more of each kind. Only
    // once both sides are bounded: before that the score is a placeholder.
    const asked: [ComparisonAnswer, number][] = [3, 7, 8, 9].flatMap((score) =>
      (["more", "less", "same"] as const).map(
        (answer): [ComparisonAnswer, number] => [answer, score]
      )
    );
    const middleOf = (answers: [ComparisonAnswer, number][]) => {
      const { scores } = suggestRating(stateOf(...answers))!;
      return (scores[0] + scores[scores.length - 1]) / 2;
    };
    const wrongWay: unknown[] = [];
    for (let code = 0; code < asked.length ** 4; code += 1) {
      const answers = [0, 1, 2, 3].map(
        (i) => asked[Math.floor(code / asked.length ** i) % asked.length]
      );
      const kinds = new Set(answers.map(([answer]) => answer));
      if (!kinds.has("more") || !kinds.has("less")) continue;
      const before = middleOf(answers);
      for (const score of [3, 7, 8, 9]) {
        if (middleOf([...answers, ["less", score]]) > before) {
          wrongWay.push([...answers, ["less", score]]);
        }
        if (middleOf([...answers, ["more", score]]) < before) {
          wrongWay.push([...answers, ["more", score]]);
        }
      }
    }
    expect(wrongWay).toEqual([]);
  });

  it("suggests nothing without an answer", () => {
    expect(suggestRating(INITIAL_HELP_ME_RATE_STATE)).toBeNull();
  });
});

describe("the question flow", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    "finds a true score of %i on a full list in 3 to 5 answers",
    (truth) => {
      const { state, suggestion } = run(FULL_POOL, honest(truth));
      expect(suggestion?.scores).toEqual([truth]);
      expect(state.answered.length).toBeGreaterThanOrEqual(3);
      expect(state.answered.length).toBeLessThanOrEqual(5);
    }
  );

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    "mixes genres on the way to a %i",
    (truth) => {
      const { state } = run(FULL_POOL, honest(truth));
      expect(new Set(kindsAsked(state, 3))).toEqual(
        new Set(["similar", "different"])
      );
      if (state.answered.length > 3) {
        const kinds = kindsAsked(state);
        expect(kinds.filter((k) => k === "similar").length).toBeGreaterThan(1);
        expect(kinds.filter((k) => k === "different").length).toBeGreaterThan(
          1
        );
      }
    }
  );

  it("asks the lone different-genre anime by the third question", () => {
    // Sits at a score binary search would never visit for this user.
    const pool = [
      ...[4, 5, 6, 7, 8, 9].flatMap((score) =>
        [0, 1].map((i) => rated(score, { key: `r${score}-${i}` }))
      ),
      rated(1, { key: "romance", genres: DIFFERENT }),
    ];
    const { state } = run(pool, honest(8));
    expect(
      state.answered.slice(0, 3).map(({ comparison }) => comparison.key)
    ).toContain("romance");
  });

  it("uses only the other kind when the list lacks one", () => {
    const pool = FULL_POOL.filter((c) => c.genres === DIFFERENT);
    const { state, suggestion } = run(pool, honest(6));
    expect(state.answered.length).toBeGreaterThanOrEqual(3);
    expect(new Set(kindsAsked(state))).toEqual(new Set(["different"]));
    expect(suggestion?.scores).toEqual([6]);
  });

  it("carries on after 'about the same'", () => {
    const first = nextComparison(
      INITIAL_HELP_ME_RATE_STATE,
      FULL_POOL,
      TARGET_GENRES
    )!;
    const { state } = run(FULL_POOL, honest(first.rating));
    expect(state.answered[0].answer).toBe("same");
    expect(state.answered.length).toBeGreaterThanOrEqual(3);
  });

  it("confirms with a different anime on either side of the best score", () => {
    const state = stateOf(["same", 7]);
    const pool = [5, 6, 7, 8, 9].map((score) => rated(score));
    const second = nextComparison(state, pool, TARGET_GENRES)!;
    const third = nextComparison(
      applyAnswer(state, second, honest(7)(second)),
      pool,
      TARGET_GENRES
    )!;
    expect([second.rating, third.rating].sort()).toEqual([6, 8]);
  });

  it("checks a tie with different anime, offering both if it holds", () => {
    const pool = [7, 7, 7, 8, 8, 8].map((score, i) =>
      rated(score, { key: `r${score}-${i}` })
    );
    const { state, suggestion } = run(pool, ({ rating }) =>
      rating === 7 ? "more" : "less"
    );
    expect(state.answered).toHaveLength(5);
    expect(suggestion?.scores).toEqual([7, 8]);
  });

  it("stops checking a tie once an answer breaks it", () => {
    const pool = [rated(6), rated(7), rated(8), rated(8, { key: "other 8" })];
    const { state, suggestion } = run(pool, ({ key, rating }) =>
      key === "other 8" ? "same" : rating <= 7 ? "more" : "less"
    );
    expect(state.answered).toHaveLength(3);
    expect(suggestion?.scores).toEqual([8]);
  });

  it("stops at three when a tie has nothing left to break it", () => {
    const pool = [rated(6), rated(7), rated(8), rated(2)];
    const { state, suggestion } = run(pool, ({ rating }) =>
      rating <= 7 ? "more" : "less"
    );
    expect(state.answered).toHaveLength(3);
    expect(suggestion?.scores).toEqual([7, 8]);
  });

  it("prefers the most recently updated anime at a score", () => {
    const pool = [
      rated(7, { key: "old", updatedAt: "2025-01-01T00:00:00.000Z" }),
      rated(7, { key: "new", updatedAt: "2026-06-01T00:00:00.000Z" }),
    ];
    expect(
      nextComparison(INITIAL_HELP_ME_RATE_STATE, pool, TARGET_GENRES)?.key
    ).toBe("new");
  });

  it("never re-offers a skipped anime, or counts it", () => {
    let skipsLeft = 4;
    const seen: string[] = [];
    const { state, suggestion } = run(FULL_POOL, (comparison) => {
      seen.push(comparison.key);
      return skipsLeft-- > 0 ? "skip" : honest(7)(comparison);
    });
    expect(state.skipped).toHaveLength(4);
    expect(new Set(seen).size).toBe(seen.length);
    expect(state.answered.length).toBeGreaterThanOrEqual(3);
    expect(suggestion?.rough).toBe(false);
  });

  it("gives a rough score when skips leave fewer than three", () => {
    const pool = [rated(5), rated(7), rated(9)];
    const { state, suggestion } = run(pool, (comparison) =>
      comparison.rating === 9 ? "skip" : honest(6)(comparison)
    );
    expect(state.answered).toHaveLength(2);
    expect(suggestion).toEqual({ scores: [6], rough: true });
  });

  it("ends with no suggestion when everything is skipped", () => {
    const pool = [rated(5), rated(7), rated(9)];
    const { state, suggestion } = run(pool, () => "skip");
    expect(state.skipped).toHaveLength(3);
    expect(suggestion).toBeNull();
  });

  it("always suggests valid scores, even for inconsistent answers", () => {
    // Every sequence of five answers over a small, lopsided list.
    const answers: ComparisonAnswer[] = ["more", "less", "same"];
    const pool = [1, 4, 5, 5, 8, 10, 10].map((score, i) =>
      rated(score, {
        key: `r${i}`,
        genres: i % 3 === 0 ? DIFFERENT : SIMILAR,
      })
    );
    for (let code = 0; code < 3 ** 5; code += 1) {
      let rest = code;
      const { state, suggestion } = run(pool, () => {
        const answer = answers[rest % 3];
        rest = Math.floor(rest / 3);
        return answer;
      });
      expect(state.answered.length).toBeGreaterThanOrEqual(3);
      expect(state.answered.length).toBeLessThanOrEqual(5);
      const scores = suggestion!.scores;
      for (const score of scores) {
        expect(Number.isInteger(score) && score >= 1 && score <= 10).toBe(true);
      }
      if (scores.length === 2) expect(scores[1] - scores[0]).toBe(1);
    }
  });
});

describe("tieBounds", () => {
  it("finds the closest answer on each side", () => {
    const { answered } = stateOf(
      ["more", 5],
      ["more", 7],
      ["less", 9],
      ["less", 8]
    );
    const bounds = tieBounds(answered, [7, 8]);
    expect(bounds?.worse.rating).toBe(7);
    expect(bounds?.better.rating).toBe(8);
  });

  it("has none when two 'about the same' answers tie", () => {
    const { answered } = stateOf(["same", 7], ["same", 8], ["more", 5]);
    expect(suggestRating({ answered, skipped: [] })?.scores).toEqual([7, 8]);
    expect(tieBounds(answered, [7, 8])).toBeNull();
  });
});

describe("toRateTarget", () => {
  const seasons = [
    makeAnime({ franchise_key: 10, genres: "Action, Drama" }),
    makeAnime({ franchise_key: 10, genres: "Drama, Mystery" }),
  ];

  it("takes its medium from the title, and a series is always anime", () => {
    const manga = makeAnime({ media_type: "manga", franchise_key: null });
    expect(
      toRateTarget({ kind: "anime", anime_id: manga.id }, "M", [manga]).media
    ).toBe("manga");
    expect(
      toRateTarget({ kind: "franchise", franchise_key: 10 }, "S", [manga]).media
    ).toBe("anime");
  });

  it("gives a season its own series' key", () => {
    const target = { kind: "anime", anime_id: seasons[0].id } as const;
    expect(toRateTarget(target, "S1", [seasons[0]])).toEqual({
      target,
      franchiseKey: 10,
      media: "anime",
      title: "S1",
      genres: ["Action", "Drama"],
    });
  });

  it("gives a series every member's genres, and its key without any", () => {
    const target = { kind: "franchise", franchise_key: 10 } as const;
    expect(toRateTarget(target, "S", seasons).genres).toEqual([
      "Action",
      "Drama",
      "Mystery",
    ]);
    expect(toRateTarget(target, "S", []).franchiseKey).toBe(10);
  });
});

describe("canHelpRate", () => {
  it("needs three comparisons across two scores", () => {
    const seven = (key: string) => rated(7, { key });
    expect(canHelpRate([rated(7), rated(8)])).toBe(false);
    expect(canHelpRate([seven("a"), seven("b"), seven("c")])).toBe(false);
    expect(canHelpRate([seven("a"), seven("b"), rated(8)])).toBe(true);
  });
});

describe("genreKind", () => {
  it("compares genres, and makes no claim when either side has none", () => {
    expect(genreKind(["Drama", "Action"], TARGET_GENRES)).toBe("similar");
    expect(genreKind(["Romance"], TARGET_GENRES)).toBe("different");
    expect(genreKind([], TARGET_GENRES)).toBeNull();
    expect(genreKind(["Romance"], [])).toBeNull();
  });
});

describe("toRatedComparisons", () => {
  const season = (
    name: string,
    franchiseKey: number | null,
    rating: number | null,
    genres = "Action"
  ) => {
    const anime = makeAnime({ name, franchise_key: franchiseKey, genres });
    return makeAnimeListEntry({ anime_id: anime.id, anime, rating });
  };

  const orphan = makeFranchise({
    anilist_root_id: 20,
    display_title: "Orphan",
  });
  const titan1 = season("Titan S1", 10, 8, "Action, Drama");
  const titan2 = season("Titan S2", 10, 9, "Action, Mystery");
  const solo = season("Solo", null, 6);
  const cards = cardsForView(
    buildProfileListCards(
      [
        titan1,
        titan2,
        solo,
        season("Unrated", null, null),
        makeFranchiseListEntry({ franchise_key: 10, rating: 9 }),
        makeFranchiseListEntry({ franchise_key: 20, rating: 5 }),
      ],
      [orphan]
    ),
    "all"
  );
  const titles = (comparisons: RatedComparison[]) =>
    comparisons.map((comparison) => comparison.title).sort();

  it("offers rated series, seasons and standalone shows alike", () => {
    const pool = toRatedComparisons(
      cards,
      { target: { kind: "anime", anime_id: "elsewhere" }, franchiseKey: null },
      {
        franchises: [orphan],
        genreRows: [
          { franchise_key: 20, genres: "Romance" },
          { franchise_key: 99, genres: "Horror" },
        ],
      }
    );
    expect(titles(pool)).toEqual([
      "Orphan",
      "Solo",
      "Titan S1",
      "Titan S1",
      "Titan S2",
    ]);
    // The series' genres are its seasons' combined; a series with no seasons
    // in the list falls back to the ones looked up for it.
    expect(pool.find((c) => c.key === "f:10")?.genres).toEqual([
      "Action",
      "Drama",
      "Mystery",
    ]);
    expect(pool.find((c) => c.title === "Orphan")?.genres).toEqual(["Romance"]);
    // Season 1 and its series share a title, so the level tells them apart.
    expect(
      pool.filter((c) => c.title === "Titan S1").map((c) => c.isSeries)
    ).toEqual([true, false]);
  });

  it("leaves out a series' own seasons, and a season's own series", () => {
    for (const target of [
      { kind: "franchise", franchise_key: 10 } as const,
      { kind: "anime", anime_id: titan1.anime_id } as const,
      // A third season that isn't in the list yet.
      { kind: "anime", anime_id: "titan-3" } as const,
    ]) {
      expect(
        titles(
          toRatedComparisons(
            cards,
            { target, franchiseKey: 10 },
            { franchises: [orphan] }
          )
        )
      ).toEqual(["Orphan", "Solo"]);
    }
  });

  it("leaves out a series whose metadata didn't load", () => {
    expect(
      titles(
        toRatedComparisons(cards, {
          target: { kind: "franchise", franchise_key: 10 },
          franchiseKey: 10,
        })
      )
    ).toEqual(["Solo"]);
  });

  it("leaves out a standalone show being re-rated", () => {
    expect(
      titles(
        toRatedComparisons(cards, {
          target: { kind: "anime", anime_id: solo.anime_id },
          franchiseKey: null,
        })
      )
    ).not.toContain("Solo");
  });
});
