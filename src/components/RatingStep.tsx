/**
 * src/components/RatingStep.tsx
 *
 * The rating step shared by the Create composer and the list edit modal: its
 * "Your rating" header, the picker, and the "Help me rate" button that
 * swaps the picker for the comparison flow. Accepting a suggestion only calls
 * `onChange`, exactly as picking a rating does — saving is the caller's job.
 */
import { useEffect, useId, useRef, useState } from "react";
import { RotateCcw, Scale } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useRatedComparisons } from "../hooks/useRatedComparisons";
import {
  HELP_ME_RATE_BUTTON,
  HELP_ME_RATE_COPY,
  HELP_ME_RATE_TEXT_BUTTON,
} from "../constants/listEntry";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { canHelpRate } from "../utils/helpMeRate";
import type { RatedComparison, RateTarget } from "../utils/helpMeRate";
import { HelpMeRate } from "./HelpMeRate";
import { RatingPicker } from "./RatingPicker";

// #region Types
interface RatingStepProps {
  /** Canonical, 1–100. */
  value: number | null;
  onChange: (score: number | null) => void;
  /** Copy beside the dial, explaining that a rating is optional. */
  hint: string;
  /** Shown before "Optional" on forms that number this step. */
  stepNumber?: string;
  /** Matches the headings of the steps around it. */
  headingLevel: "h2" | "h3";
  dialBackgroundClass?: string;
  /**
   * What is being rated. Without it there is nothing to compare, so no
   * "Help me rate" button renders. Remount (via `key`) when it changes to a
   * different anime, so a flow in progress doesn't carry over.
   */
  rateTarget?: RateTarget;
  disabled?: boolean;
}

/** "skipped" is the picker again, noting that the flow found nothing. */
type View = "picker" | "comparing" | "skipped";
// #endregion Types

const HEADING_SIZES = { h2: "text-xl", h3: "text-lg" };

// #region Component Logic
export const RatingStep = ({
  value,
  onChange,
  hint,
  stepNumber,
  headingLevel: Heading,
  dialBackgroundClass,
  rateTarget,
  disabled = false,
}: RatingStepProps) => {
  const { user } = useAuth();
  const [view, setView] = useState<View>("picker");
  const pool = useRatedComparisons(rateTarget);
  // The pool as it was when the flow opened: a background refetch can change
  // the live one, or briefly unload it, which would lose the answers so far.
  const [flowPool, setFlowPool] = useState<RatedComparison[]>([]);
  const canHelp = !!pool && canHelpRate(pool);
  const showHint = !!pool && !canHelp;
  const hintId = useId();

  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const previousView = useRef<View>(view);

  // Leaving the flow unmounts the button that was pressed, so put focus back
  // where it started — or on the note that explains why there's no result.
  useEffect(() => {
    if (previousView.current === "comparing" && view !== "comparing") {
      (view === "skipped" ? noteRef : helpButtonRef).current?.focus();
    }
    previousView.current = view;
  }, [view]);

  const startComparing = () => {
    if (!pool) return;
    setFlowPool(pool);
    setView("comparing");
  };

  const handleChange = (score: number | null) => {
    setView("picker");
    onChange(score);
  };

  const showHelp = !!user && !!rateTarget;
  const comparing = view === "comparing" && showHelp;
  // #endregion Component Logic

  // #region Render
  return (
    <>
      <div
        className={`flex flex-wrap justify-between gap-3 ${showHelp ? "items-start" : "items-center"}`}
      >
        <div>
          {stepNumber ? (
            <p className="font-mono text-xs font-semibold text-rose-400">
              {stepNumber}{" "}
              <span className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                Optional
              </span>
            </p>
          ) : (
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Optional
            </p>
          )}
          <Heading
            className={`mt-1 font-semibold text-white ${HEADING_SIZES[Heading]}`}
          >
            Your rating
          </Heading>
        </div>

        {!comparing && (
          <div className="flex items-center gap-3">
            {showHelp && (
              <button
                ref={helpButtonRef}
                type="button"
                disabled={disabled || !canHelp}
                aria-describedby={showHint ? hintId : undefined}
                onClick={startComparing}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-400/10 px-3 text-sm font-semibold whitespace-nowrap text-rose-200 hover:border-rose-400/60 hover:bg-rose-400/20 ${HELP_ME_RATE_BUTTON}`}
              >
                <Scale aria-hidden className="size-4 shrink-0" />
                {HELP_ME_RATE_COPY.button}
              </button>
            )}
            {value != null && (
              <button
                type="button"
                onClick={() => handleChange(null)}
                className="cursor-pointer text-sm text-zinc-500 transition-colors hover:text-zinc-200"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {showHint && (
        <p id={hintId} className="mt-2 text-xs leading-normal text-zinc-400">
          {HELP_ME_RATE_COPY.disabledHint(
            MEDIA_COPY[rateTarget?.media ?? "anime"].noun
          )}
        </p>
      )}

      <div className="mt-4">
        {comparing ? (
          <HelpMeRate
            rateTarget={rateTarget}
            pool={flowPool}
            onAccept={handleChange}
            onCancel={() => setView("picker")}
            onNoResult={() => setView("skipped")}
            disabled={disabled}
          />
        ) : (
          <>
            {view === "skipped" && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-field px-3.5 py-3">
                <p
                  ref={noteRef}
                  tabIndex={-1}
                  className="text-sm leading-normal text-zinc-300 focus:outline-none"
                >
                  {HELP_ME_RATE_COPY.noResult}
                </p>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={startComparing}
                  className={HELP_ME_RATE_TEXT_BUTTON}
                >
                  <RotateCcw aria-hidden className="size-3.5" />
                  Try again
                </button>
              </div>
            )}
            <RatingPicker
              value={value}
              onChange={handleChange}
              hint={hint}
              dialBackgroundClass={dialBackgroundClass}
              disabled={disabled}
            />
          </>
        )}
      </div>
    </>
  );
  // #endregion Render
};
