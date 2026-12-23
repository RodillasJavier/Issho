/**
 * src/utils/score.test.ts
 *
 * Every rating in the app passes through these conversions, in both
 * directions. A slip here shows everyone the wrong number, or stores one.
 */
import { describe, expect, it } from "vitest";
import { RATING_SCALE_IDS, RATING_SCALES } from "../constants/ratingScale";
import type { RatingScale } from "../types/database.types";
import {
  formatAverageScore,
  formatScore,
  fromScore,
  parseScore,
  snapScore,
  stepScore,
  toScore,
} from "./score";

describe("formatScore", () => {
  it.each<[RatingScale, string]>([
    ["stars_5", "4.5"],
    ["point_10", "9"],
    ["point_10_decimal", "8.7"],
    ["point_100", "87"],
  ])("shows a stored 87 on %s as %s", (scale, expected) => {
    expect(formatScore(87, scale)).toBe(expected);
  });

  it("shows whole stars bare but keeps the decimal scale's zero", () => {
    expect(formatScore(80, "stars_5")).toBe("4");
    expect(formatScore(80, "point_10_decimal")).toBe("8.0");
  });

  it("never rounds a low score down to zero", () => {
    expect(formatScore(1, "stars_5")).toBe("0.5");
    expect(formatScore(1, "point_10")).toBe("1");
    expect(formatScore(1, "point_10_decimal")).toBe("0.1");
    expect(formatScore(1, "point_100")).toBe("1");
  });

  it.each(RATING_SCALE_IDS)("shows a perfect score as the max on %s", (id) => {
    expect(fromScore(100, id)).toBe(RATING_SCALES[id].max);
  });
});

describe("toScore", () => {
  it.each(RATING_SCALE_IDS)("round-trips every step of %s", (id) => {
    const { step } = RATING_SCALES[id];
    for (let score = step; score <= 100; score += step) {
      expect(snapScore(score, id)).toBe(score);
      expect(toScore(fromScore(score, id), id)).toBe(score);
    }
  });

  it("stores the value the issue asked for", () => {
    expect(toScore(9.8, "point_10_decimal")).toBe(98);
  });

  it("clamps to 1–100, the range the column accepts", () => {
    expect(toScore(55, "point_10_decimal")).toBe(100);
    expect(toScore(0.01, "point_10_decimal")).toBe(1);
  });
});

describe("parseScore", () => {
  it("reads a typed value on the scale it was typed in", () => {
    expect(parseScore("9.8", "point_10_decimal")).toBe(98);
    expect(parseScore("87", "point_100")).toBe(87);
  });

  it("accepts a decimal comma and stray spaces", () => {
    expect(parseScore(" 8,7 ", "point_10_decimal")).toBe(87);
  });

  it.each(["", " ", "abc", "0", "-3", "8.7.1", "Infinity"])(
    "rejects %j rather than guessing",
    (text) => {
      expect(parseScore(text, "point_10_decimal")).toBeNull();
    }
  );
});

describe("formatAverageScore", () => {
  it.each<[RatingScale, string]>([
    ["stars_5", "4.3"],
    ["point_10", "8.5"],
    ["point_10_decimal", "8.5"],
    ["point_100", "85"],
  ])("shows an average of 85 on %s as %s", (scale, expected) => {
    expect(formatAverageScore(85, scale)).toBe(expected);
  });
});

describe("stepScore", () => {
  it("moves one step from the rating as shown", () => {
    // 87 reads as 4.5 stars, so one step is 5 or 4.
    expect(stepScore(87, 1, "stars_5")).toBe(100);
    expect(stepScore(87, -1, "stars_5")).toBe(80);
    expect(stepScore(87, 1, "point_10_decimal")).toBe(88);
  });

  it("stops at the ends of the scale", () => {
    expect(stepScore(100, 1, "point_100")).toBe(100);
    expect(stepScore(1, -1, "point_100")).toBe(1);
    expect(stepScore(10, -1, "stars_5")).toBe(10);
  });

  it("steps from a score below the scale's lowest as from the lowest", () => {
    // 0.3 out of 10 reads as half a star.
    expect(stepScore(3, 1, "stars_5")).toBe(20);
    expect(stepScore(3, -1, "stars_5")).toBe(3);
  });

  it("starts an unrated entry in the middle", () => {
    expect(stepScore(null, 1, "stars_5")).toBe(50);
  });
});
