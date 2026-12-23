/**
 * src/utils/score.ts
 *
 * Converts between canonical scores and the scale a viewer reads them in.
 *
 * A field called `score` is always canonical: an integer from 1 to 100, as
 * stored. It becomes a "rating" only on its way to or from the screen, and
 * only through these functions.
 */
import { RATING_SCALES } from "../constants/ratingScale";
import type { RatingScale } from "../types/database.types";

export const MIN_SCORE = 1;
export const MAX_SCORE = 100;
/** Where an input starts from when there is no rating yet. */
export const START_SCORE = 50;

const clampScore = (score: number) =>
  Math.min(MAX_SCORE, Math.max(MIN_SCORE, Math.round(score)));

/**
 * The nearest score the scale can express. A score that falls between steps
 * (87 on the 10-point scale) snaps for display only; nothing writes it back.
 */
export const snapScore = (score: number, scale: RatingScale): number => {
  const { step } = RATING_SCALES[scale];
  return Math.max(step, Math.round(score / step) * step);
};

/**
 * One step up or down the scale from the rating as shown. At either end the
 * score stays as it is. Unrated starts from the middle.
 */
export const stepScore = (
  score: number | null,
  direction: 1 | -1,
  scale: RatingScale
): number => {
  if (score == null) return START_SCORE;
  const { step } = RATING_SCALES[scale];
  const next = snapScore(score, scale) + direction * step;
  return next < step || next > MAX_SCORE ? score : next;
};

/** A value on `scale` (4.5 stars, 8.7, 87) as a canonical score. */
export const toScore = (value: number, scale: RatingScale): number =>
  clampScore((value / RATING_SCALES[scale].max) * MAX_SCORE);

/** A canonical score as a value on `scale`. */
export const fromScore = (score: number, scale: RatingScale): number =>
  (snapScore(score, scale) * RATING_SCALES[scale].max) / MAX_SCORE;

/**
 * A canonical score as the viewer reads it, without the "/max".
 */
export const formatScore = (score: number, scale: RatingScale): string => {
  const value = fromScore(score, scale);
  const { fixedDecimals } = RATING_SCALES[scale];
  return fixedDecimals == null ? String(value) : value.toFixed(fixedDecimals);
};

/** An average of canonical scores as the viewer reads it, without the "/max". */
export const formatAverageScore = (
  average: number,
  scale: RatingScale
): string => {
  const { max, averageDecimals } = RATING_SCALES[scale];
  return ((average / MAX_SCORE) * max).toFixed(averageDecimals);
};

/**
 * What someone typed into a rating field, as a canonical score. Accepts a
 * decimal comma. Null when it isn't a positive number.
 */
export const parseScore = (text: string, scale: RatingScale): number | null => {
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) && value > 0 ? toScore(value, scale) : null;
};
