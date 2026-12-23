/**
 * src/api/calendar.ts
 *
 * Query options for the calendar's two AniList reads, cached per week and per
 * season so moving back and forth between them costs no further requests.
 * Signed-in only, like every AniList read: callers mount these behind the
 * session check.
 */
import { queryOptions } from "@tanstack/react-query";
import {
  fetchAiringSchedule,
  fetchSeason,
  type AniListSeason,
} from "../services/anilistApi";
import { anilistRetryOptions } from "./anilistRetry";

const CACHE_OPTIONS = {
  // Schedules shift by the odd delay, not by the minute.
  staleTime: 15 * 60 * 1000,
  gcTime: 60 * 60 * 1000,
  ...anilistRetryOptions,
};

/**
 * @param start First moment of the week
 * @param end First moment of the next one
 */
export const airingWeekQueryOptions = (start: Date, end: Date) => {
  const from = start.getTime() / 1000;
  const to = end.getTime() / 1000;
  return queryOptions({
    queryKey: ["anilistCalendar", "week", from, to],
    queryFn: () => fetchAiringSchedule(from, to),
    ...CACHE_OPTIONS,
  });
};

export const seasonQueryOptions = (season: AniListSeason, year: number) =>
  queryOptions({
    queryKey: ["anilistCalendar", "season", season, year],
    queryFn: () => fetchSeason(season, year),
    ...CACHE_OPTIONS,
  });
