/**
 * src/components/HelpMeRate.tsx
 *
 * The comparison flow behind "Help me rate": asks whether the user liked this
 * anime more or less than a few they've already scored, then suggests a score.
 * Rendered inline by RatingStep in place of the picker. All state is local and
 * thrown away on unmount; the only thing that leaves is the accepted score.
 */
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Equal,
  Lock,
  RotateCcw,
  X,
} from "lucide-react";
import {
  HELP_ME_RATE_BUTTON,
  HELP_ME_RATE_COPY,
  HELP_ME_RATE_TEXT_BUTTON,
} from "../constants/listEntry";
import { MEDIA_COPY } from "../constants/mediaCopy";
import {
  INITIAL_HELP_ME_RATE_STATE,
  MAX_COMPARISONS,
  applyAnswer,
  genreKind,
  nextComparison,
  suggestRating,
  tieBounds,
} from "../utils/helpMeRate";
import { yearRangeLabel } from "../utils/franchise";
import { formatScore } from "../utils/score";
import { RATING_SCALES } from "../constants/ratingScale";
import { useRatingScale } from "../hooks/useRatingScale";
import { ScoreText } from "./ScoreText";
import type {
  AnsweredComparison,
  ComparisonAnswer,
  RatedComparison,
  RateTarget,
  RatingSuggestion,
} from "../utils/helpMeRate";

// #region Types & Constants
interface HelpMeRateProps {
  rateTarget: RateTarget;
  /** Expected to stay the same for the life of the flow. */
  pool: RatedComparison[];
  /** The user took a suggested score (canonical, like every score here). */
  onAccept: (score: number) => void;
  onCancel: () => void;
  /** Every comparison was skipped, so there is nothing to suggest. */
  onNoResult: () => void;
  disabled?: boolean;
}

const ANSWER_ICONS = { more: ChevronUp, same: Equal, less: ChevronDown };
const ANSWERS: ComparisonAnswer[] = ["more", "same", "less"];

const EYEBROW =
  "font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400";
const BLOCK_BUTTON = `flex h-11 items-center justify-center gap-2 rounded-lg text-sm ${HELP_ME_RATE_BUTTON}`;

/** "a 7", but "an 8" (or 8.0, or 80). */
const withArticle = (rating: string) =>
  `${rating.startsWith("8") ? "an" : "a"} ${rating}`;

const comparisonCount = (count: number) =>
  `${count} comparison${count === 1 ? "" : "s"}`;
// #endregion Types & Constants

// #region Component Logic
export const HelpMeRate = ({
  rateTarget,
  pool,
  onAccept,
  onCancel,
  onNoResult,
  disabled = false,
}: HelpMeRateProps) => {
  const { scale } = useRatingScale();
  // The pool's scores are snapped to the scale it was opened on, so the flow
  // finishes on that one even if the viewer's changes in another tab.
  const [flowScale] = useState(scale);
  const firstComparison = () =>
    nextComparison(
      INITIAL_HELP_ME_RATE_STATE,
      pool,
      rateTarget.genres,
      flowScale
    );

  const [state, setState] = useState(INITIAL_HELP_ME_RATE_STATE);
  // Held rather than derived, so the target's genres loading late can't swap
  // the question out from under the user. Null once it's time for the result.
  const [current, setCurrent] = useState(firstComparison);

  const suggestion = current ? null : suggestRating(state, flowScale);

  // Each step replaces the button that was just pressed, which would drop
  // keyboard and screen-reader users back at the top of the page.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    // The panel is taller than the picker it replaces, so without this the
    // answers can open below the edit modal's fold.
    panelRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [current?.key]);

  const handleAnswer = (answer: ComparisonAnswer | "skip") => {
    if (!current) return;
    const nextState = applyAnswer(state, current, answer);
    const next = nextComparison(nextState, pool, rateTarget.genres, flowScale);
    if (!next && nextState.answered.length === 0) {
      onNoResult();
      return;
    }
    setState(nextState);
    setCurrent(next);
  };

  const handleStartOver = () => {
    setState(INITIAL_HELP_ME_RATE_STATE);
    setCurrent(firstComparison());
  };
  // #endregion Component Logic

  // #region Render
  return (
    // A container, not a viewport breakpoint: the composer's rating card is
    // narrow even on a wide screen.
    <div ref={panelRef} className="@container scroll-mt-20 scroll-mb-4">
      <div className="rounded-xl border border-zinc-800 bg-field p-4">
        <div className="flex items-center justify-between gap-3">
          <p className={EYEBROW}>
            {current
              ? `Comparison ${state.answered.length + 1} of up to ${MAX_COMPARISONS}`
              : "Suggested score"}
          </p>
          <button
            type="button"
            onClick={onCancel}
            className={HELP_ME_RATE_TEXT_BUTTON}
          >
            <X aria-hidden className="size-3.5" />
            Cancel
          </button>
        </div>

        {current && (
          <>
            <h4
              ref={headingRef}
              tabIndex={-1}
              className="mt-3 text-base leading-relaxed text-zinc-300 focus:outline-none"
            >
              Did you like{" "}
              <strong className="font-semibold text-white">
                {rateTarget.title}
              </strong>{" "}
              more or less than this?
            </h4>
            <ComparisonCard
              comparison={current}
              targetGenres={rateTarget.genres}
            />
            <div className="mt-3 grid gap-2 @md:grid-cols-3">
              {ANSWERS.map((answer) => {
                const Icon = ANSWER_ICONS[answer];
                return (
                  <button
                    key={answer}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleAnswer(answer)}
                    className={`border border-zinc-700 bg-zinc-900 font-semibold text-zinc-100 hover:border-zinc-600 hover:bg-zinc-800 ${BLOCK_BUTTON}`}
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {HELP_ME_RATE_COPY.answers[answer]}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleAnswer("skip")}
                className={HELP_ME_RATE_TEXT_BUTTON}
              >
                {HELP_ME_RATE_COPY.skip}
              </button>
            </div>
          </>
        )}

        {suggestion && (
          <Result
            suggestion={suggestion}
            answered={state.answered}
            noun={MEDIA_COPY[rateTarget.media].noun}
            headingRef={headingRef}
            onAccept={onAccept}
            onStartOver={handleStartOver}
            disabled={disabled}
          />
        )}

        {/* Always mounted: a live region only announces changes to it. */}
        <p aria-live="polite" className="sr-only">
          {suggestion &&
            `Suggested score: ${suggestion.scores.map((score) => formatScore(score, scale)).join(" or ")} out of ${RATING_SCALES[scale].max}`}
        </p>
      </div>
    </div>
  );
  // #endregion Render
};

// #region Subcomponents
const ComparisonCard = ({
  comparison,
  targetGenres,
}: {
  comparison: RatedComparison;
  targetGenres: string[];
}) => {
  const kind = genreKind(comparison.genres, targetGenres);
  const meta = [
    comparison.isSeries && HELP_ME_RATE_COPY.wholeSeries,
    yearRangeLabel(comparison.years),
    comparison.genres.slice(0, 2).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mt-3 flex items-center gap-3 rounded-lg border border-zinc-800 bg-surface p-3">
      {comparison.coverUrl ? (
        <img
          src={comparison.coverUrl}
          alt=""
          className="h-20 w-14 shrink-0 rounded-md border border-white/10 object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="h-20 w-14 shrink-0 rounded-md border border-white/10 bg-zinc-800"
        />
      )}
      <div className="min-w-0">
        <p className="text-base font-semibold text-white">{comparison.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          {meta && <span>{meta}</span>}
          {kind && (
            <span className="rounded-full border border-zinc-700 px-2 py-px text-[11px] text-zinc-300">
              {HELP_ME_RATE_COPY.genreTags[kind]}
            </span>
          )}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
          <Lock aria-hidden className="size-3 shrink-0" />
          {HELP_ME_RATE_COPY.hiddenRating}
        </p>
      </div>
    </div>
  );
};

const Result = ({
  suggestion: { scores, rough },
  answered,
  noun,
  headingRef,
  onAccept,
  onStartOver,
  disabled,
}: {
  suggestion: RatingSuggestion;
  answered: AnsweredComparison[];
  /** What the site tracks: "anime" or "manga". */
  noun: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onAccept: (score: number) => void;
  onStartOver: () => void;
  disabled: boolean;
}) => {
  const { scale } = useRatingScale();
  const count = (
    <strong className="font-semibold text-white">
      {comparisonCount(answered.length)}
    </strong>
  );

  if (scores.length === 2) {
    const [low, high] = scores;
    return (
      <>
        <h4
          ref={headingRef}
          tabIndex={-1}
          className="mt-3 text-lg font-semibold text-white focus:outline-none"
        >
          It's between {withArticle(formatScore(low, scale))} and{" "}
          {withArticle(formatScore(high, scale))}
        </h4>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
          <TieExplanation scores={scores} answered={answered} /> Which feels
          closer?
          {rough && <> This is a rough guess, from only {count}.</>}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {scores.map((score) => (
            <button
              key={score}
              type="button"
              disabled={disabled}
              aria-label={`Use ${formatScore(score, scale)} out of ${RATING_SCALES[scale].max}`}
              onClick={() => onAccept(score)}
              className={`flex h-16 items-center justify-center rounded-lg border border-rose-400/40 bg-rose-400/10 font-mono text-3xl leading-none font-semibold text-rose-200 hover:border-rose-400/60 hover:bg-rose-400/20 ${HELP_ME_RATE_BUTTON}`}
            >
              <ScoreText
                score={score}
                maxClassName="ml-0.5 text-sm leading-none text-zinc-400"
              />
            </button>
          ))}
        </div>
        <ComparisonList answered={answered} />
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            disabled={disabled}
            onClick={onStartOver}
            className={HELP_ME_RATE_TEXT_BUTTON}
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Start over
          </button>
        </div>
      </>
    );
  }

  const [score] = scores;
  return (
    <>
      <div className="mt-3 flex items-center gap-4">
        <h4
          ref={headingRef}
          tabIndex={-1}
          className="font-mono text-5xl leading-none font-semibold text-rose-400 focus:outline-none"
        >
          <ScoreText
            score={score}
            maxClassName="ml-0.5 text-base text-zinc-500"
          />
        </h4>
        <p className="text-sm leading-relaxed text-zinc-300">
          {rough ? (
            <>A rough guess, based on only {count}</>
          ) : (
            <>Based on {count}</>
          )}{" "}
          with {noun} you've already rated. You can still change it before you
          save.
        </p>
      </div>
      <ComparisonList answered={answered} />
      <div className="mt-4 grid gap-2 @md:grid-cols-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAccept(score)}
          className={`bg-rose-500 font-semibold text-white hover:bg-rose-600 @md:col-span-2 ${BLOCK_BUTTON}`}
        >
          <Check aria-hidden className="size-4" />
          Use {formatScore(score, scale)}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onStartOver}
          className={`border border-zinc-800 font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-100 ${BLOCK_BUTTON}`}
        >
          <RotateCcw aria-hidden className="size-4" />
          Start over
        </button>
      </div>
    </>
  );
};

/** Names the closest comparison on each side of a two-score result. */
const TieExplanation = ({
  scores,
  answered,
}: {
  scores: [number, number];
  answered: AnsweredComparison[];
}) => {
  const bounds = tieBounds(answered, scores);
  if (!bounds) return <>Your comparisons point to both.</>;

  const named = ({ title, isSeries, score }: RatedComparison) => (
    <>
      <strong className="font-semibold text-white">{title}</strong>
      {isSeries && " as a whole series"} (
      <strong className="font-semibold text-white">
        <ScoreText score={score} showMax={false} />
      </strong>
      )
    </>
  );
  return (
    <>
      You liked it more than {named(bounds.worse)} and less than{" "}
      {named(bounds.better)}.
    </>
  );
};

const ComparisonList = ({ answered }: { answered: AnsweredComparison[] }) => (
  <>
    <p className={`mt-4 ${EYEBROW}`}>Your {comparisonCount(answered.length)}</p>
    <ul className="mt-2 divide-y divide-zinc-800 rounded-lg border border-zinc-800 bg-surface">
      {answered.map(({ comparison, answer }) => {
        const Icon = ANSWER_ICONS[answer];
        return (
          <li
            key={comparison.key}
            className="flex min-h-9 items-center gap-2.5 px-3 py-1.5"
          >
            <Icon aria-hidden className="size-3.5 shrink-0 text-zinc-400" />
            <p className="min-w-0 flex-1 text-sm leading-snug text-zinc-400">
              {HELP_ME_RATE_COPY.answered[answer]}{" "}
              <strong className="font-semibold text-zinc-100">
                {comparison.title}
              </strong>
              {comparison.isSeries && (
                <span className="text-xs text-zinc-500">
                  {" "}
                  · {HELP_ME_RATE_COPY.wholeSeries}
                </span>
              )}
            </p>
            <p className="font-mono text-sm font-semibold text-rose-400">
              <ScoreText
                score={comparison.score}
                maxClassName="text-[11px] text-zinc-400"
              />
            </p>
          </li>
        );
      })}
    </ul>
  </>
);
// #endregion Subcomponents
