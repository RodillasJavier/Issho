/**
 * src/components/StarRatingInput.tsx
 *
 * Five stars in half-star steps, for RatingPicker. Tap or drag across them;
 * the left half of a star gives a half. Tapping the current rating clears it.
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Star } from "lucide-react";
import { RATING_SCALES } from "../constants/ratingScale";
import { cn, focusRing } from "../styles/tokens";
import type { RatingInputProps } from "../types/ratingInput";
import {
  formatScore,
  fromScore,
  MAX_SCORE,
  snapScore,
  stepScore,
} from "../utils/score";

const STARS = [1, 2, 3, 4, 5];
/** Half a star, in canonical points. */
const HALF = RATING_SCALES.stars_5.step;

/** The half star under the pointer, clamped so a drag can overshoot. */
const scoreAt = (event: PointerEvent<HTMLElement>) => {
  const { left, width } = event.currentTarget.getBoundingClientRect();
  const halves = Math.ceil(
    ((event.clientX - left) / width) * (MAX_SCORE / HALF)
  );
  return Math.min(MAX_SCORE, Math.max(HALF, halves * HALF));
};

const ARROW_DIRECTION: Record<string, 1 | -1> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

// #region Component
export const StarRatingInput = ({
  value,
  onChange,
  disabled = false,
}: RatingInputProps) => {
  /** Score under the pointer: a preview until it is released. */
  const [preview, setPreview] = useState<number | null>(null);
  /** Set from press to release. `moved`: it has been off the current rating. */
  const press = useRef<{ moved: boolean } | null>(null);

  const current = value == null ? null : snapScore(value, "stars_5");
  const lit = preview ?? current ?? 0;

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (disabled || event.button !== 0) return;
    // Keeps the drag going when the finger leaves the row.
    event.currentTarget.setPointerCapture(event.pointerId);
    const score = scoreAt(event);
    press.current = { moved: score !== current };
    setPreview(score);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (disabled) return;
    const score = scoreAt(event);
    if (press.current && score !== current) press.current.moved = true;
    // Touch has no hover, so only a mouse previews without pressing.
    if (press.current || event.pointerType === "mouse") setPreview(score);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!press.current) return;
    const { moved } = press.current;
    const score = scoreAt(event);
    press.current = null;
    setPreview(null);
    onChange(score === current && !moved ? null : score);
  };

  const cancel = () => {
    press.current = null;
    setPreview(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;
    let next: number | null;
    if (event.key in ARROW_DIRECTION) {
      next = stepScore(value, ARROW_DIRECTION[event.key], "stars_5");
    } else if (event.key === "Home") next = HALF;
    else if (event.key === "End") next = MAX_SCORE;
    else if (event.key === "Backspace" || event.key === "Delete") next = null;
    else return;
    event.preventDefault();
    onChange(next);
  };

  return (
    <div className="mt-4">
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Rating in stars"
        aria-disabled={disabled}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value == null ? 0 : fromScore(value, "stars_5")}
        aria-valuetext={
          value == null
            ? "Not rated"
            : `${formatScore(value, "stars_5")} out of 5 stars`
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => !press.current && setPreview(null)}
        onPointerCancel={cancel}
        onKeyDown={handleKeyDown}
        // Pulled left so the first star lines up with the dial above it.
        className={cn(
          "-ml-2.5 flex max-w-75 touch-pan-y rounded-lg py-1 select-none",
          focusRing,
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        )}
      >
        {STARS.map((star) => {
          const filled = Math.min(1, Math.max(0, lit / (HALF * 2) - star + 1));
          return (
            <span
              key={star}
              className="pointer-events-none flex flex-1 justify-center"
            >
              <span className="relative size-10">
                <Star aria-hidden className="size-10 text-zinc-700" />
                <Star
                  aria-hidden
                  className="absolute inset-0 size-10 fill-current text-rose-400"
                  style={{ clipPath: `inset(0 ${(1 - filled) * 100}% 0 0)` }}
                />
              </span>
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        Tap or drag. Left half of a star gives a half.
      </p>
    </div>
  );
};
// #endregion Component
