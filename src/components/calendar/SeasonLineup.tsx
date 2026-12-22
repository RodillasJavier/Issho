/**
 * src/components/calendar/SeasonLineup.tsx
 *
 * The calendar's season view: every title that premieres in a season, sorted,
 * filtered and paged in memory over one cached fetch. The season, filters and
 * page all live in the URL.
 */
import { useMemo } from "react";
import { useLocation } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useNow } from "../../hooks/useNow";
import { useCalendarMatches } from "../../hooks/useCalendarMatches";
import { useOpenAniListTitle } from "../../hooks/useOpenAniListTitle";
import { useUrlPage } from "../../hooks/useUrlPage";
import { useUrlParam } from "../../hooks/useUrlParam";
import { seasonQueryOptions } from "../../api/calendar";
import {
  AIRING_FILTERS,
  FORMAT_FILTERS,
  SEASONS,
  SEASON_SORTS,
  STEP_SETTLE_MS,
  isAiringFilter,
  isFormatFilter,
  isSeason,
  isSeasonSort,
} from "../../constants/calendar";
import { filterSeason, seasonOf, sortSeason } from "../../utils/calendar";
import { TabList } from "../TabList";
import { Button } from "../ui/Button";
import { Pagination } from "../ui/Pagination";
import { SelectMenu } from "../ui/SelectMenu";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { CalendarNotices } from "./CalendarNotices";
import { SeasonCard } from "./SeasonCard";

const ITEMS_PER_PAGE = 20;
const FIRST_YEAR = 1940;
/** Next-episode labels only name a day, so there's no need to tick faster. */
const TICK_MS = 5 * 60_000;

const gridClassName =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5";

export const SeasonLineup = () => {
  // #region Component Logic
  const now = useNow(TICK_MS);
  const current = seasonOf(new Date(now));
  // AniList lists announced shows about a year out.
  const lastYear = current.year + 1;
  const isYear = (value: string | null): value is string =>
    value !== null &&
    /^\d{4}$/.test(value) &&
    +value >= FIRST_YEAR &&
    +value <= lastYear;

  const [season, setSeason] = useUrlParam("season", current.season, isSeason);
  const [yearParam, setYear] = useUrlParam(
    "year",
    String(current.year),
    isYear
  );
  const year = Number(yearParam);
  const [format, setFormat] = useUrlParam("format", "all", isFormatFilter);
  const [airing, setAiring] = useUrlParam("status", "all", isAiringFilter);
  const [sort, setSort] = useUrlParam("sort", "trending", isSeasonSort);

  const matches = useCalendarMatches();
  const { search } = useLocation();
  const { open, openingId, openError } = useOpenAniListTitle(true, search);
  // A season already in the cache still shows straight away.
  const lineupKey = `${season} ${year}`;
  const settled = useDebouncedValue(lineupKey, STEP_SETTLE_MS) === lineupKey;
  const lineup = useQuery({
    ...seasonQueryOptions(season, year),
    enabled: settled,
  });

  const titles = useMemo(
    () =>
      lineup.data &&
      sortSeason(filterSeason(lineup.data, { format, airing }), sort),
    [lineup.data, format, airing, sort]
  );
  const { pageNumber, pageCount, pageItems, goPrev, goNext } = useUrlPage(
    titles,
    ITEMS_PER_PAGE
  );
  const isFiltered = format !== "all" || airing !== "all";
  const seasonLabel = SEASONS.find(({ value }) => value === season)!.label;
  // #endregion Component Logic

  // #region Render
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <TabList
            value={season}
            onChange={setSeason}
            options={SEASONS}
            ariaLabel="Season"
          />
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={ChevronLeft}
              aria-label="Previous year"
              disabled={year <= FIRST_YEAR}
              onClick={() => setYear(String(year - 1))}
            />
            <span className="px-1.5 font-semibold text-content">{year}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={ChevronRight}
              aria-label="Next year"
              disabled={year >= lastYear}
              onClick={() => setYear(String(year + 1))}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SelectMenu
            label="Format"
            align="left"
            options={FORMAT_FILTERS}
            value={format}
            onChange={setFormat}
          />
          <SelectMenu
            label="Airing"
            align="left"
            options={AIRING_FILTERS}
            value={airing}
            onChange={setAiring}
          />
          <SelectMenu
            label="Sort"
            icon={ArrowUpDown}
            align="left"
            options={SEASON_SORTS}
            value={sort}
            onChange={setSort}
          />
        </div>
      </div>

      <section
        aria-labelledby="season-heading"
        aria-busy={!titles}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="season-heading"
            className="text-sm font-semibold tracking-widest text-zinc-300 uppercase"
          >
            {seasonLabel} {year}
            {titles && (
              <span
                aria-live="polite"
                className="ml-2 font-mono text-xs font-normal tracking-normal text-content-subtle normal-case"
              >
                {isFiltered
                  ? `${titles.length} of ${lineup.data!.length} titles`
                  : `${titles.length} ${titles.length === 1 ? "title" : "titles"}`}
              </span>
            )}
          </h2>
          <Pagination
            pageNumber={pageNumber}
            pageCount={pageCount}
            onPrevPage={goPrev}
            onNextPage={goNext}
            label="Top pagination"
          />
        </div>

        <CalendarNotices
          query={lineup}
          matches={matches}
          openError={openError}
        />

        {!titles ? (
          !lineup.isError && (
            <div className={gridClassName}>
              {Array.from({ length: 10 }).map((_, index) => (
                <Skeleton
                  key={index}
                  className="aspect-1/2 w-full rounded-xl"
                />
              ))}
            </div>
          )
        ) : titles.length === 0 ? (
          isFiltered ? (
            <EmptyState
              title="Nothing matches those filters"
              hint="Set Format or Airing back to All to see more of the season."
            />
          ) : (
            <EmptyState
              title={`Nothing listed for ${seasonLabel} ${year} yet`}
              hint="Shows appear here once AniList has a date for them."
            />
          )
        ) : (
          <>
            <div className={gridClassName}>
              {pageItems.map((media) => (
                <SeasonCard
                  key={media.id}
                  media={media}
                  now={now}
                  matches={matches}
                  opening={openingId === media.id}
                  onOpen={() => void open(media.id)}
                />
              ))}
            </div>
            <Pagination
              pageNumber={pageNumber}
              pageCount={pageCount}
              onPrevPage={goPrev}
              onNextPage={goNext}
              className="mt-4"
              label="Bottom pagination"
            />
          </>
        )}
      </section>
    </>
  );
  // #endregion Render
};
