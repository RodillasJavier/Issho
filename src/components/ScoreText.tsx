/**
 * src/components/ScoreText.tsx
 *
 * A stored score as text in the viewer's rating scale: "8.7/10", or just
 * "8.7" where the layout has no room for the maximum. An unrated score reads
 * as a dash.
 */
import { RATING_SCALES } from "../constants/ratingScale";
import { useRatingScale } from "../hooks/useRatingScale";
import { formatAverageScore, formatScore } from "../utils/score";

interface ScoreTextProps {
  /** Canonical, 1–100. */
  score: number | null;
  showMax?: boolean;
  /** Styles the "/10" apart from the value. */
  maxClassName?: string;
  /** The score is a mean of several, so it may fall between steps. */
  average?: boolean;
}

export const ScoreText = ({
  score,
  showMax = true,
  maxClassName,
  average = false,
}: ScoreTextProps) => {
  const { scale, pending } = useRatingScale();
  const format = average ? formatAverageScore : formatScore;
  const value = score == null ? "—" : format(score, scale);
  const max = `/${RATING_SCALES[scale].max}`;

  return (
    // Hidden rather than absent while pending, so nothing around it shifts.
    <span className={pending ? "invisible" : undefined}>
      {!showMax ? (
        value
      ) : maxClassName ? (
        <>
          {value}
          <span className={maxClassName}>{max}</span>
        </>
      ) : (
        value + max
      )}
    </span>
  );
};
