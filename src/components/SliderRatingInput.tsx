/**
 * src/components/SliderRatingInput.tsx
 *
 * The fine-grained rating input, for RatingPicker's decimal and 100-point
 * scales: a slider for getting close, and a stepper with a text field for
 * landing exactly. Both scales have one step per canonical point, so the
 * slider runs on the canonical score itself.
 */
import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { RATING_SCALES } from "../constants/ratingScale";
import { cn, focusRing } from "../styles/tokens";
import type { RatingScale } from "../types/database.types";
import type { RatingInputProps } from "../types/ratingInput";
import {
  formatScore,
  MAX_SCORE,
  MIN_SCORE,
  parseScore,
  START_SCORE,
  stepScore,
} from "../utils/score";

// #region Types
interface SliderRatingInputProps extends RatingInputProps {
  scale: Extract<RatingScale, "point_10_decimal" | "point_100">;
}
// #endregion Types

const STEP_BUTTON_CLASSNAME = cn(
  "size-11 shrink-0 cursor-pointer rounded-md border border-line bg-field text-sm font-semibold text-zinc-300 transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50",
  focusRing
);

// #region Component
export const SliderRatingInput = ({
  scale,
  value,
  onChange,
  disabled = false,
}: SliderRatingInputProps) => {
  /**
   * The field's text while it is being edited, and the rating it started
   * from. Null shows the rating.
   */
  const [draft, setDraft] = useState<{
    text: string;
    before: number | null;
  } | null>(null);

  const { max } = RATING_SCALES[scale];
  const shown = value == null ? "" : formatScore(value, scale);
  const step = formatScore(MIN_SCORE, scale);

  const stepBy = (direction: 1 | -1) =>
    onChange(stepScore(value, direction, scale));

  const handleType = (typed: string) => {
    setDraft({ text: typed, before: draft ? draft.before : value });
    // A half-typed value ("", "0.") leaves the rating alone until blur.
    const score = parseScore(typed, scale);
    if (score != null) onChange(score);
  };

  const finishTyping = () => {
    if (!draft) return;
    if (draft.text.trim() === "") onChange(null);
    // "1o" passed through "1" on its way to being a typo, so undo that too.
    else if (parseScore(draft.text, scale) == null && value !== draft.before) {
      onChange(draft.before);
    }
    setDraft(null);
  };

  const handleTextKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    // Enter finishes the number rather than submitting the form around it.
    event.preventDefault();
    event.currentTarget.blur();
  };

  return (
    <div className="mt-4">
      <input
        type="range"
        min={MIN_SCORE}
        max={MAX_SCORE}
        step={1}
        value={value ?? START_SCORE}
        disabled={disabled}
        aria-label="Rating"
        aria-valuetext={value == null ? "Not rated" : `${shown} out of ${max}`}
        data-unset={value == null ? "" : undefined}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        // Tapping the thumb where it already rests changes nothing, so no
        // change event would fire to set the first rating.
        onClick={(event) =>
          value == null && onChange(event.currentTarget.valueAsNumber)
        }
        className={cn("rating-slider block rounded-md", focusRing)}
        style={
          {
            "--fill":
              ((value ?? START_SCORE) - MIN_SCORE) / (MAX_SCORE - MIN_SCORE),
          } as CSSProperties
        }
      />
      <div
        aria-hidden
        className="flex justify-between font-mono text-[10px] text-zinc-500"
      >
        {[MIN_SCORE, MAX_SCORE / 2, MAX_SCORE].map((tick) => (
          <span key={tick}>{formatScore(tick, scale)}</span>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          aria-label={`Lower by ${step}`}
          onClick={() => stepBy(-1)}
          className={STEP_BUTTON_CLASSNAME}
        >
          −
        </button>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="—"
          value={draft?.text ?? shown}
          disabled={disabled}
          aria-label={`Rating out of ${max}`}
          onChange={(event) => handleType(event.target.value)}
          onFocus={(event) => event.target.select()}
          onBlur={finishTyping}
          onKeyDown={handleTextKey}
          className={cn(
            "h-11 w-18 shrink-0 rounded-md border border-rose-400/60 bg-field text-center font-mono text-sm font-semibold text-rose-200 disabled:cursor-not-allowed disabled:opacity-50",
            focusRing
          )}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={`Raise by ${step}`}
          onClick={() => stepBy(1)}
          className={STEP_BUTTON_CLASSNAME}
        >
          +
        </button>
        <span className="ml-1.5 text-xs text-zinc-500">
          Drag, tap − / +, or type. Steps of {step}.
        </span>
      </div>
    </div>
  );
};
// #endregion Component
