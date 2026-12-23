/**
 * src/constants/ratingScale.ts
 *
 * The rating scales a user can pick, and how each maps onto the canonical
 * score every rating is stored as (an integer from 1 to 100).
 */
import type { RatingScale } from "../types/database.types";

interface RatingScaleSpec {
  label: string;
  description: string;
  /** The top of the scale, as shown after the slash: 4.5/5, 87/100. */
  max: number;
  /**
   * The smallest difference the scale can express, in canonical points. Also
   * the scale's minimum: half a star, 1, 0.1 and 1 respectively.
   */
  step: number;
  /** Always show this many decimals, so ratings line up (8.0 beside 8.7). */
  fixedDecimals?: number;
  /** Averages land between steps, so they get their own precision. */
  averageDecimals: number;
}

export const RATING_SCALES: Record<RatingScale, RatingScaleSpec> = {
  stars_5: {
    label: "5 stars",
    description: "Half-star steps",
    max: 5,
    step: 10,
    averageDecimals: 1,
  },
  point_10: {
    label: "10 point",
    description: "Whole numbers · default",
    max: 10,
    step: 10,
    averageDecimals: 1,
  },
  point_10_decimal: {
    label: "10 point, decimal",
    description: "One decimal place",
    max: 10,
    step: 1,
    fixedDecimals: 1,
    averageDecimals: 1,
  },
  point_100: {
    label: "100 point",
    description: "Whole numbers",
    max: 100,
    step: 1,
    averageDecimals: 0,
  },
};

/** In the order Settings lists them. */
export const RATING_SCALE_IDS = Object.keys(RATING_SCALES) as RatingScale[];

/** Matches the column default, and is what signed-out visitors see. */
export const DEFAULT_RATING_SCALE: RatingScale = "point_10";
