/**
 * src/utils/helpMeRate.ts
 *
 * The logic behind "Help me rate": pick anime the user has already scored to
 * compare against, and turn "liked it more / less / about the same" into a
 * suggested score. Pure and React-free; the flow's state is a plain value the
 * component holds and throws away — nothing here is ever persisted.
 *
 * Scores are canonical (1–100), and compared and suggested in the steps of the
 * viewer's scale: someone who rates in decimals can be offered a 7.6, someone
 * on whole numbers only ever a 7 or an 8.
 *
 * The suggestion is the score that sits closest to all the answers together
 * (see `fitScores`). Questions narrow that set first, binary
 * search style, then double-check it with different anime at the scores
 * around it.
 */
import { RATING_SCALES } from "../constants/ratingScale";
import { combinedGenres } from "./anime";
import { MAX_SCORE, snapScore } from "./score";
import type {
  Anime,
  Franchise,
  MediaType,
  RatingScale,
} from "../types/database.types";
import type { ListTarget } from "../types/listEntry";
import type { ProfileListCardModel } from "./listEntries";

// #region Types & Constants
/** Below this many answers a suggestion is only a rough guess. */
const MIN_COMPARISONS = 3;
export const MAX_COMPARISONS = 5;
/** Comparisons wanted from each genre kind by the end, when the list allows. */
const GENRE_QUOTA = 2;

/** Thirds and the like don't add up exactly, so ties need some slack. */
const ROUNDING_ERROR = 1e-9;

/**
 * How far past the best (or worst) anime asked about to go on a fine scale.
 * One step would be 0.1, which hardly says "liked it more".
 */
const FINE_REACH = 5;

/** Every score the scale can express, lowest first. */
const scoresOn = (scale: RatingScale): number[] => {
  const { step } = RATING_SCALES[scale];
  return Array.from({ length: MAX_SCORE / step }, (_, i) => (i + 1) * step);
};

/** Steps too small to be worth choosing between, like 7.5 or 7.6. */
const isFine = (scale: RatingScale): boolean =>
  RATING_SCALES[scale].step < RATING_SCALES.point_10.step;

/** What is being rated, and what it must not be compared against. */
export interface RateTarget {
  target: ListTarget;
  /**
   * The franchise the target belongs to. A season's `ListTarget` carries only
   * its anime id, which can't tell its own series and sibling seasons apart
   * from everyone else's.
   */
  franchiseKey: number | null;
  /** Its site: a title is only ever compared against others of its medium. */
  media: MediaType;
  title: string;
  genres: string[];
}

/** An anime or series the user has already scored. */
export interface RatedComparison {
  key: string;
  title: string;
  /** A whole series, which often shares its title and cover with season 1. */
  isSeries: boolean;
  coverUrl: string | null;
  years: number[];
  genres: string[];
  /** Canonical, snapped to the viewer's scale: what they'd say they gave it. */
  score: number;
  updatedAt: string;
}

export type ComparisonAnswer = "more" | "less" | "same";

export interface AnsweredComparison {
  comparison: RatedComparison;
  answer: ComparisonAnswer;
}

export interface HelpMeRateState {
  answered: AnsweredComparison[];
  /** Keys of comparisons the user couldn't make. */
  skipped: string[];
}

export interface RatingSuggestion {
  /**
   * One score, or two neighbouring ones that fit equally well. Fine scales
   * always get one.
   */
  scores: [number] | [number, number];
  /** Fewer than `MIN_COMPARISONS` answers were available. */
  rough: boolean;
}

export type GenreKind = "similar" | "different";

export const INITIAL_HELP_ME_RATE_STATE: HelpMeRateState = {
  answered: [],
  skipped: [],
};
// #endregion Types & Constants

// #region Comparison pool
/**
 * Describe what is being rated.
 *
 * @param anime the season being rated, or every member of the series
 */
export const toRateTarget = (
  target: ListTarget,
  title: string,
  anime: (Anime | undefined)[]
): RateTarget => ({
  target,
  franchiseKey:
    target.kind === "franchise"
      ? target.franchise_key
      : (anime[0]?.franchise_key ?? null),
  // Series are anime only; manga is flat.
  media:
    target.kind === "franchise" ? "anime" : (anime[0]?.media_type ?? "anime"),
  title,
  genres: combinedGenres(anime),
});

/** Looked up for series with none of their seasons in the list. */
interface SeriesMetadata {
  franchises?: Pick<Franchise, "anilist_root_id">[];
  genreRows?: Pick<Anime, "franchise_key" | "genres">[];
}

/**
 * The cards that can be compared against: everything the user has scored, at
 * either level, except the target and the rest of its own franchise.
 *
 * @param cards the user's whole list at the "all" view level
 * @param rateTarget what is being rated
 * @param scale the viewer's rating scale
 * @param metadata a series card with no seasons takes its genres from here,
 *   and is left out when its franchise row is missing: it would show up as
 *   "Unknown Series", which nobody can compare anything to
 */
export const toRatedComparisons = (
  cards: ProfileListCardModel[],
  { target, franchiseKey }: Pick<RateTarget, "target" | "franchiseKey">,
  scale: RatingScale,
  { franchises = [], genreRows = [] }: SeriesMetadata = {}
): RatedComparison[] => {
  const named = new Set(franchises.map((row) => row.anilist_root_id));

  return cards.flatMap((card) => {
    if (card.score == null) return [];
    if (target.kind === "anime" && card.animeId === target.anime_id) return [];
    if (card.franchiseKey != null && card.franchiseKey === franchiseKey) {
      return [];
    }

    const seriesOnly = card.seasons.length === 0;
    if (seriesOnly && !named.has(card.franchiseKey!)) return [];

    return [
      {
        key: card.groupKey,
        title: card.title,
        isSeries: card.isFranchise,
        coverUrl: card.coverUrl,
        years: card.years,
        genres: combinedGenres(
          seriesOnly
            ? genreRows.filter((row) => row.franchise_key === card.franchiseKey)
            : card.seasons.map((season) => season.anime)
        ),
        score: snapScore(card.score, scale),
        updatedAt: card.updatedAt,
      },
    ];
  });
};

/** Whether a pool is big and varied enough for comparisons to mean anything. */
export const canHelpRate = (pool: RatedComparison[]): boolean =>
  pool.length >= MIN_COMPARISONS &&
  new Set(pool.map((comparison) => comparison.score)).size >= 2;

/** Null when either side's genres are unknown, so no claim can be made. */
export const genreKind = (
  genres: string[],
  targetGenres: string[]
): GenreKind | null => {
  if (genres.length === 0 || targetGenres.length === 0) return null;
  return genres.some((genre) => targetGenres.includes(genre))
    ? "similar"
    : "different";
};
// #endregion Comparison pool

// #region Scoring
/** "About the same" pins a score, where more/less only rule out one side. */
const answerWeight = (answer: ComparisonAnswer): number =>
  answer === "same" ? 2 : 1;

/**
 * How far a score is from agreeing with an answer; 0 means it agrees. Liking
 * something more than the top score can only mean the top, and likewise at
 * the bottom.
 */
const missDistance = (
  score: number,
  { comparison, answer }: AnsweredComparison,
  step: number
): number => {
  if (answer === "same") return Math.abs(score - comparison.score);
  return answer === "more"
    ? Math.max(0, Math.min(comparison.score + step, MAX_SCORE) - score)
    : Math.max(0, score - Math.max(comparison.score - step, step));
};

/**
 * The scores closest to the answers as a whole, ascending: every score that
 * agrees with all of them, or failing that, whichever misses by the least.
 *
 * The "more" and "less" answers at one score share a single say. Hearing the
 * same one again confirms it but isn't a second vote: someone who likes this
 * more than every 7 and less than every 8 is between the two, however many of
 * each they were asked about. Averaging them, rather than dropping repeats, is
 * also what keeps "less" from ever raising the result, or "more" lowering it.
 */
const fitScores = (
  answered: AnsweredComparison[],
  scale: RatingScale
): number[] => {
  const { step } = RATING_SCALES[scale];
  const share = ({ comparison, answer }: AnsweredComparison) =>
    answer === "same"
      ? 1
      : 1 /
        answered.filter(
          (item) =>
            item.answer !== "same" && item.comparison.score === comparison.score
        ).length;

  const fits = scoresOn(scale).map((score) => ({
    score,
    miss: answered.reduce(
      (total, item) =>
        total +
        missDistance(score, item, step) *
          answerWeight(item.answer) *
          share(item),
      0
    ),
  }));

  const leastMiss = Math.min(...fits.map((fit) => fit.miss));
  return fits
    .filter((fit) => fit.miss - leastMiss < ROUNDING_ERROR)
    .map((fit) => fit.score);
};

/** Reduce the best-fitting scores to the one, or neighbouring two, to offer. */
const pickScores = (
  fits: number[],
  answered: AnsweredComparison[],
  scale: RatingScale
): RatingSuggestion["scores"] => {
  const low = fits[0];
  const high = fits[fits.length - 1];
  const middle = (low + high) / 2;
  const allMore = answered.every((item) => item.answer === "more");
  const allLess = answered.every((item) => item.answer === "less");

  if (isFine(scale)) {
    // Never further out than the middle of what's left, near either end.
    if (allMore) return [Math.round(Math.min(middle, low + FINE_REACH))];
    if (allLess) return [Math.round(Math.max(middle, high - FINE_REACH))];
    return [Math.round(middle)];
  }

  // Open-ended: it beat everything asked about (or nothing), so go one step
  // past the furthest score asked rather than guessing how far beyond.
  if (allMore) return [low];
  if (allLess) return [high];

  // Bounded on both sides: the middle, which is two scores when it falls
  // between them.
  const { step } = RATING_SCALES[scale];
  return middle % step === 0
    ? [middle]
    : [middle - step / 2, middle + step / 2];
};

/**
 * The score the answers so far point to.
 *
 * @returns the suggestion, or null when nothing has been answered
 */
export const suggestRating = (
  { answered }: HelpMeRateState,
  scale: RatingScale
): RatingSuggestion | null =>
  answered.length === 0
    ? null
    : {
        scores: pickScores(fitScores(answered, scale), answered, scale),
        rough: answered.length < MIN_COMPARISONS,
      };

/**
 * The answers either side of a two-score suggestion, to explain it with.
 *
 * @returns null when a side has none — two "about the same" answers can tie
 */
export const tieBounds = (
  answered: AnsweredComparison[],
  [low, high]: [number, number]
): { worse: RatedComparison; better: RatedComparison } | null => {
  const comparisonsAnswered = (wanted: ComparisonAnswer) =>
    answered
      .filter(({ answer }) => answer === wanted)
      .map(({ comparison }) => comparison);

  const worse = comparisonsAnswered("more")
    .filter(({ score }) => score <= low)
    .sort((a, b) => b.score - a.score)[0];
  const better = comparisonsAnswered("less")
    .filter(({ score }) => score >= high)
    .sort((a, b) => a.score - b.score)[0];
  return worse && better ? { worse, better } : null;
};
// #endregion Scoring

// #region Choosing questions
const ascending = (a: number, b: number) => a - b;

/**
 * Which score to ask about next, out of the ones `candidates` can supply.
 *
 * @returns null when no candidate would tell us anything worth asking
 */
const nextScore = (
  answered: AnsweredComparison[],
  candidates: RatedComparison[],
  scale: RatingScale
): number | null => {
  const available = [
    ...new Set(candidates.map((comparison) => comparison.score)),
  ].sort(ascending);
  if (available.length === 0) return null;

  // Narrowing: halve the scores still in play that haven't been asked about.
  const asked = answered.map((item) => item.comparison.score);
  const fits =
    answered.length > 0 ? fitScores(answered, scale) : scoresOn(scale);
  const open = available.filter(
    (score) => fits.includes(score) && !asked.includes(score)
  );
  if (open.length > 0) return open[Math.floor(open.length / 2)];

  // Confirming: a second opinion from either side of the current best. For a
  // tie, the two tied scores are the sides.
  const best = pickScores(fits, answered, scale);
  const middle = (best[0] + best[best.length - 1]) / 2;
  const enough = answered.length >= MIN_COMPARISONS;
  const timesAsked = (side: number) =>
    asked.filter(
      (score) => Math.sign(score - middle) === Math.sign(side - middle)
    ).length;

  const sides = [
    available.filter((score) => score < middle).at(-1),
    available.find((score) => score > middle),
  ]
    .filter((score) => score !== undefined)
    // Past the minimum there's only a tie left to break, and only another
    // anime at one of the tied scores can break it.
    .filter((score) => !enough || best.includes(score))
    // Whichever side has been checked less, then whichever is closer.
    .sort(
      (a, b) =>
        timesAsked(a) - timesAsked(b) ||
        Math.abs(a - middle) - Math.abs(b - middle)
    );

  // Failing either side, more anime at the best score itself is still worth
  // it to reach the minimum.
  return sides[0] ?? (enough ? null : available[0]);
};

/**
 * Pick the next anime to compare against, balancing two aims: ask about the
 * score that tells us most, and mix anime that share a genre with the target
 * and ones that don't.
 *
 * @param state the answers and skips so far
 * @param pool everything that can be compared against
 * @param targetGenres genres of the anime being rated
 * @param scale the viewer's rating scale
 * @returns the next comparison, or null when it's time to show the result
 */
export const nextComparison = (
  state: HelpMeRateState,
  pool: RatedComparison[],
  targetGenres: string[],
  scale: RatingScale
): RatedComparison | null => {
  const { answered, skipped } = state;
  if (answered.length >= MAX_COMPARISONS) return null;

  const used = new Set([
    ...skipped,
    ...answered.map((item) => item.comparison.key),
  ]);
  const askable = pool.filter((comparison) => !used.has(comparison.key));

  const kindOf = (comparison: RatedComparison) =>
    genreKind(comparison.genres, targetGenres);
  const askedOfKind = (kind: GenreKind) =>
    answered.filter((item) => kindOf(item.comparison) === kind).length;

  const wantedKind: GenreKind =
    askedOfKind("different") < askedOfKind("similar") ? "different" : "similar";
  const wantedCount = askedOfKind(wantedKind);

  // Normally the score comes first and genre only picks among the anime at
  // that score. But the third question is the last chance to have asked both
  // kinds, and past the minimum the extra ones go to whichever is short.
  const genreFirst =
    (answered.length === MIN_COMPARISONS - 1 && wantedCount === 0) ||
    (answered.length >= MIN_COMPARISONS && wantedCount < GENRE_QUOTA);

  const ofWantedKind = genreFirst
    ? askable.filter((comparison) => kindOf(comparison) === wantedKind)
    : [];
  const score =
    nextScore(answered, ofWantedKind, scale) ??
    nextScore(answered, askable, scale);
  if (score == null) return null;

  // Unknown genres last: they help neither side of the mix.
  const kindRank = (comparison: RatedComparison) => {
    const kind = kindOf(comparison);
    if (kind === wantedKind) return 0;
    return kind == null ? 2 : 1;
  };
  return askable
    .filter((comparison) => comparison.score === score)
    .sort(
      (a, b) =>
        kindRank(a) - kindRank(b) || b.updatedAt.localeCompare(a.updatedAt)
    )[0];
};

/**
 * Record an answer, or a skip. A skipped comparison is never offered again
 * and doesn't count as one of the comparisons.
 */
export const applyAnswer = (
  state: HelpMeRateState,
  comparison: RatedComparison,
  answer: ComparisonAnswer | "skip"
): HelpMeRateState =>
  answer === "skip"
    ? { ...state, skipped: [...state.skipped, comparison.key] }
    : { ...state, answered: [...state.answered, { comparison, answer }] };
// #endregion Choosing questions
