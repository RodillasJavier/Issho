/**
 * src/components/RatingPicker.tsx
 *
 * The rating control: a conic-gradient score dial above the input for the
 * viewer's rating scale. Shared by the Create composer and the list edit
 * modal.
 *
 * Takes and reports canonical scores (1–100). It reports only what the user
 * enters: a stored 87 shown as 9/10 stays 87 unless they pick something, so
 * saving a form never rounds a rating nobody touched.
 */
import { useRatingScale } from "../hooks/useRatingScale";
import { cn, focusRing } from "../styles/tokens";
import type { RatingInputProps } from "../types/ratingInput";
import { fromScore, toScore } from "../utils/score";
import { ScoreText } from "./ScoreText";
import { SliderRatingInput } from "./SliderRatingInput";
import { StarRatingInput } from "./StarRatingInput";

// #region Types
interface RatingPickerProps extends RatingInputProps {
  /** Copy beside the dial, explaining that a rating is optional. */
  hint: string;
  /** Matches the surface the dial sits on, so its centre reads as a hole. */
  dialBackgroundClass?: string;
}
// #endregion Types

const TEN_POINTS = Array.from({ length: 10 }, (_, index) => index + 1);

// #region Render
const TenPointInput = ({ value, onChange, disabled }: RatingInputProps) => (
  <div className="mt-4 grid grid-cols-5 gap-2">
    {TEN_POINTS.map((point) => {
      const active = value != null && fromScore(value, "point_10") === point;
      return (
        <button
          key={point}
          type="button"
          disabled={disabled}
          aria-label={`Rate ${point} out of 10`}
          aria-pressed={active}
          onClick={() => onChange(active ? null : toScore(point, "point_10"))}
          className={cn(
            "cursor-pointer rounded-md border py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            focusRing,
            active
              ? "border-rose-400/60 bg-rose-400/10 text-rose-200"
              : "border-line bg-field text-zinc-300 hover:border-line-strong"
          )}
        >
          {point}
        </button>
      );
    })}
  </div>
);

export const RatingPicker = ({
  value,
  onChange,
  hint,
  dialBackgroundClass = "bg-[#0c0c0f]",
  disabled = false,
}: RatingPickerProps) => {
  const { scale, pending } = useRatingScale();
  const dialDegrees = (value ?? 0) * 3.6;
  const inputProps = { value, onChange, disabled };

  return (
    <>
      <div className="flex items-center gap-4">
        <div
          aria-hidden
          className="grid size-24 shrink-0 place-items-center rounded-full p-[5px] shadow-[0_0_28px_rgba(244,63,94,0.14)]"
          style={{
            background: `conic-gradient(#f43f5e 0deg ${dialDegrees}deg, #27272a ${dialDegrees}deg 360deg)`,
          }}
        >
          <div
            className={`grid size-full place-items-center rounded-full ${dialBackgroundClass}`}
          >
            <p className="font-mono text-2xl font-semibold text-rose-400">
              <ScoreText
                score={value}
                maxClassName="ml-0.5 text-sm text-zinc-500"
              />
            </p>
          </div>
        </div>
        <p className="text-xs text-zinc-500">{hint}</p>
      </div>

      {pending ? (
        // Holds the inputs' height rather than flashing the default scale's.
        <div aria-hidden className="mt-4 h-21" />
      ) : scale === "stars_5" ? (
        <StarRatingInput {...inputProps} />
      ) : scale === "point_10" ? (
        <TenPointInput {...inputProps} />
      ) : (
        <SliderRatingInput scale={scale} {...inputProps} />
      )}
    </>
  );
};
// #endregion Render
