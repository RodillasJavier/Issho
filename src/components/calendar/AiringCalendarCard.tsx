/**
 * src/components/calendar/AiringCalendarCard.tsx
 *
 * Card in the feed's side column linking to the calendar, with a chart of the
 * current week: a bar per day, Monday first, for episodes in the viewer's My
 * shows. It reads the same cached week the calendar opens on, so following the
 * link costs no further request.
 *
 * Asks AniList, so mount it for a signed-in viewer only. Until the week is in,
 * if it never arrives, or with no shows followed, the card is a plain link
 * beside an empty chart.
 */
import { useAiringWeek } from "../../hooks/useAiringWeek";
import { useCalendarMatches } from "../../hooks/useCalendarMatches";
import { useListStatusLookup } from "../../hooks/useListStatusLookup";
import { useNow } from "../../hooks/useNow";
import { plural } from "../../constants/mediaCopy";
import { episodeCount, toDayKey, weekOf } from "../../utils/calendar";
import { FeedSideCard } from "../FeedSideCard";
import { cn } from "../../styles/tokens";

/** Only "today" depends on the time here. */
const TICK_MS = 60_000;

const MIN_BAR_PX = 6;
const MAX_BAR_PX = 30;
/** A busiest day below this doesn't fill the chart's height. */
const FULL_HEIGHT_EPISODES = 3;

const dayLetterFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "narrow",
});

export const AiringCalendarCard = () => {
  // #region Component Logic
  const now = new Date(useNow(TICK_MS));
  const today = toDayKey(now);
  const week = weekOf(now);

  // With nothing followed the chart is empty whatever airs, so don't ask.
  const { followsAny } = useListStatusLookup();
  const matches = useCalendarMatches(followsAny);
  const { byDay } = useAiringWeek(week, followsAny);

  const bars = week.map((day) => {
    const key = toDayKey(day);
    const mine = (byDay?.get(key) ?? []).filter(({ media }) =>
      matches.isMine(media)
    );
    return { day, key, count: episodeCount(mine) };
  });
  const total = bars.reduce((sum, { count }) => sum + count, 0);
  const fullHeight = Math.max(
    FULL_HEIGHT_EPISODES,
    ...bars.map(({ count }) => count)
  );
  // #endregion Component Logic

  // #region Render
  return (
    <FeedSideCard
      to="/calendar"
      eyebrow="Airing calendar"
      title={
        total > 0 ? (
          <>
            <span className="text-rose-300">
              {plural(total, "episode", "episodes")}
            </span>{" "}
            this week
          </>
        ) : (
          "See what's airing"
        )
      }
    >
      <span aria-hidden className="flex shrink-0 items-end gap-1.5">
        {bars.map(({ day, key, count }) => (
          <span
            key={key}
            className={cn(
              "flex w-2.5 flex-col items-center gap-1 font-mono text-[10px] leading-none font-semibold",
              key === today ? "text-neutral-100" : "text-neutral-500"
            )}
          >
            <span
              className={cn(
                "w-2 rounded-xs",
                count === 0
                  ? "h-1 bg-neutral-700"
                  : key === today
                    ? "bg-rose-400"
                    : key < today
                      ? "bg-rose-400/35"
                      : "bg-rose-400/60"
              )}
              style={
                count > 0
                  ? {
                      height:
                        MIN_BAR_PX +
                        ((MAX_BAR_PX - MIN_BAR_PX) * count) / fullHeight,
                    }
                  : undefined
              }
            />
            {dayLetterFormat.format(day)}
          </span>
        ))}
      </span>
    </FeedSideCard>
  );
  // #endregion Render
};
