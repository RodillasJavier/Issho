/**
 * src/hooks/useAiringWeek.ts
 *
 * One week's episodes from AniList, by the local day they air on. The calendar
 * and the feed's calendar card both read their week through this, so they
 * always share one cached request.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { airingWeekQueryOptions } from "../api/calendar";
import { addDays, groupByDay, toReleases } from "../utils/calendar";

/** @param days The week's seven days, from `weekOf` */
export function useAiringWeek(days: Date[], enabled = true) {
  const schedule = useQuery({
    ...airingWeekQueryOptions(days[0], addDays(days[0], 7)),
    enabled,
  });
  const byDay = useMemo(
    () => schedule.data && groupByDay(toReleases(schedule.data)),
    [schedule.data]
  );
  return { schedule, byDay };
}
