/**
 * src/types/ratingInput.ts
 *
 * The contract RatingPicker and its per-scale inputs share.
 */
export interface RatingInputProps {
  /** Canonical, 1–100. Null when unrated. */
  value: number | null;
  onChange: (score: number | null) => void;
  disabled?: boolean;
}
