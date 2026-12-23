/**
 * src/components/calendar/WeekSchedule.tsx
 *
 * The calendar's week view: a strip of the seven days and the selected day's
 * episodes, in the viewer's own timezone. The selected day lives in `?day=`
 * and the week is whichever one contains it.
 */
import { Fragment, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useNow } from "../../hooks/useNow";
import { useCalendarMatches } from "../../hooks/useCalendarMatches";
import { useOpenAniListTitle } from "../../hooks/useOpenAniListTitle";
import { usePatchSearchParams } from "../../hooks/usePatchSearchParams";
import { useUrlParam } from "../../hooks/useUrlParam";
import { airingWeekQueryOptions } from "../../api/calendar";
import {
  SHOW_FILTERS,
  STEP_SETTLE_MS,
  isShowFilter,
} from "../../constants/calendar";
import {
  addDays,
  clockTime,
  episodeCount,
  groupByDay,
  parseDayKey,
  timeZoneLabel,
  toDayKey,
  toReleases,
  weekOf,
} from "../../utils/calendar";
import { TabList } from "../TabList";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { CalendarNotices } from "./CalendarNotices";
import { EpisodeRow } from "./EpisodeRow";
import { cn, focusRing, radius } from "../../styles/tokens";

/** Countdowns read in minutes, so this keeps them at most half a one off. */
const TICK_MS = 30_000;

const rangeFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const fullDayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const shortDateFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});
const longWeekdayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
});

const episodesNoun = (count: number) => (count === 1 ? "episode" : "episodes");

export const WeekSchedule = () => {
  // #region Component Logic
  const now = useNow(TICK_MS);
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const [show, setShow] = useUrlParam("show", "all", isShowFilter);
  const matches = useCalendarMatches();
  const { open, openingId, openError } = useOpenAniListTitle(
    true,
    searchParams.toString()
  );

  const today = toDayKey(new Date(now));
  const selected = parseDayKey(searchParams.get("day")) ?? new Date(now);
  const selectedKey = toDayKey(selected);
  const days = weekOf(selected);
  const isToday = selectedKey === today;

  const selectDay = (date: Date) => {
    const key = toDayKey(date);
    patchSearchParams({ day: key === today ? null : key });
  };

  // A week already in the cache still shows straight away.
  const weekKey = toDayKey(days[0]);
  const settled = useDebouncedValue(weekKey, STEP_SETTLE_MS) === weekKey;
  const schedule = useQuery({
    ...airingWeekQueryOptions(days[0], addDays(days[0], 7)),
    enabled: settled,
  });
  const allByDay = useMemo(
    () => schedule.data && groupByDay(toReleases(schedule.data)),
    [schedule.data]
  );

  const mineOnly = show === "mine";
  // My shows can't be told apart until the list is in.
  const isReady = !!allByDay && (!mineOnly || matches.isLoaded);
  const releasesOn = (key: string) => {
    const releases = allByDay?.get(key) ?? [];
    return mineOnly
      ? releases.filter(({ media }) => matches.isMine(media))
      : releases;
  };

  const releases = releasesOn(selectedKey);
  const count = episodeCount(releases);
  const total = episodeCount(allByDay?.get(selectedKey) ?? []);
  // Where the "now" line goes: after everything that's out.
  const nowIndex = releases.filter(
    ({ airingAt }) => airingAt * 1000 <= now
  ).length;
  const nowLine = isToday && (
    <div className="flex items-center gap-3 py-1">
      <span className="font-mono text-xs font-semibold text-accent-line">
        Now {clockTime(now)}
      </span>
      <span aria-hidden className="h-px flex-1 bg-accent-line/60" />
    </div>
  );
  // #endregion Component Logic

  // #region Render
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={ChevronLeft}
            aria-label="Previous week"
            onClick={() => selectDay(addDays(selected, -7))}
          />
          <span className="px-1 text-sm font-semibold text-content sm:text-base">
            {rangeFormat.formatRange(days[0], days[6])}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={ChevronRight}
            aria-label="Next week"
            onClick={() => selectDay(addDays(selected, 7))}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => selectDay(new Date(now))}
          >
            Today
          </Button>
        </div>
        <div className="flex w-full flex-row-reverse items-center justify-between gap-3 sm:w-auto sm:flex-row">
          <span className="text-xs text-content-subtle sm:text-sm">
            Times in {timeZoneLabel(selected)}
          </span>
          <TabList
            value={show}
            onChange={setShow}
            options={SHOW_FILTERS}
            ariaLabel="Which shows"
          />
        </div>
      </div>

      <div
        role="group"
        aria-label="Day"
        className="grid grid-cols-7 gap-1.5 sm:gap-2"
      >
        {days.map((day) => {
          const key = toDayKey(day);
          const active = key === selectedKey;
          const dayCount = episodeCount(releasesOn(key));
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              aria-current={key === today ? "date" : undefined}
              aria-label={
                fullDayFormat.format(day) +
                (isReady ? `, ${dayCount} ${episodesNoun(dayCount)}` : "")
              }
              onClick={() => selectDay(day)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-center gap-0.5 border py-2 transition-colors sm:py-3",
                radius.inset,
                focusRing,
                active
                  ? "border-accent-line bg-accent-line/10"
                  : "border-line bg-surface hover:border-line-strong"
              )}
            >
              <span
                className={cn(
                  "text-xs",
                  active || key === today
                    ? "text-accent-text-hover"
                    : "text-content-subtle"
                )}
              >
                {weekdayFormat.format(day)}
              </span>
              <span className="text-lg font-semibold text-content sm:text-xl">
                {day.getDate()}
              </span>
              <span className="font-mono text-xs text-content-subtle">
                {isReady ? dayCount : "–"}
                <span className="hidden sm:inline">
                  {dayCount === 1 ? " ep" : " eps"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <section
        aria-labelledby="day-heading"
        aria-busy={!isReady}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="day-heading"
            className="text-sm font-semibold tracking-widest text-zinc-300 uppercase"
          >
            {isToday ? "Today" : longWeekdayFormat.format(selected)},{" "}
            {shortDateFormat.format(selected)}
          </h2>
          {isReady && (
            <p
              aria-live="polite"
              className="font-mono text-xs text-content-subtle"
            >
              {mineOnly
                ? `${count} of ${total} ${episodesNoun(total)}`
                : `${total} ${episodesNoun(total)}`}
            </p>
          )}
        </div>

        <CalendarNotices
          query={schedule}
          matches={matches}
          openError={openError}
        />

        {!isReady ? (
          // Whatever failed is explained above, with a way to retry.
          !schedule.isError &&
          !matches.failed && (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-24 w-full sm:h-19" />
              ))}
            </div>
          )
        ) : releases.length === 0 ? (
          mineOnly && total > 0 ? (
            <EmptyState
              title="None of your shows air this day"
              hint="My shows has the ones you're watching, and new seasons of series you follow."
            />
          ) : (
            <EmptyState
              title="Nothing scheduled this day"
              hint="AniList has no episodes listed for it. Try another day."
            />
          )
        ) : (
          <div className="flex flex-col gap-2">
            {releases.map((release, index) => (
              <Fragment key={release.id}>
                {index === nowIndex && nowLine}
                <EpisodeRow
                  release={release}
                  now={now}
                  matches={matches}
                  opening={openingId === release.media.id}
                  onOpen={() => void open(release.media.id)}
                />
              </Fragment>
            ))}
            {nowIndex === releases.length && nowLine}
          </div>
        )}
      </section>
    </>
  );
  // #endregion Render
};
