/**
 * src/constants/calendar.ts
 *
 * The calendar's views, filters and sort orders: the values kept in the URL
 * and the labels shown for them. The first of each list is the default.
 */
import { CalendarDays, LayoutGrid, type LucideIcon } from "lucide-react";
import { formatLabel } from "./animeFormat";
import { isOneOf } from "../utils/enumGuard";
import type { AniListSeason } from "../services/anilistApi";

export type CalendarView = "week" | "season";
export const CALENDAR_VIEWS: {
  value: CalendarView;
  label: string;
  icon: LucideIcon;
}[] = [
  { value: "week", label: "Week", icon: CalendarDays },
  { value: "season", label: "Season", icon: LayoutGrid },
];
export const isCalendarView = isOneOf(CALENDAR_VIEWS.map(({ value }) => value));

export type ShowFilter = "all" | "mine";
export const SHOW_FILTERS: { value: ShowFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "mine", label: "My shows" },
];
export const isShowFilter = isOneOf(SHOW_FILTERS.map(({ value }) => value));

/** Seasons in calendar order: Winter is January to March. */
export const SEASONS: { value: AniListSeason; label: string }[] = [
  { value: "WINTER", label: "Winter" },
  { value: "SPRING", label: "Spring" },
  { value: "SUMMER", label: "Summer" },
  { value: "FALL", label: "Fall" },
];
export const isSeason = isOneOf(SEASONS.map(({ value }) => value));

export type SeasonSort = "trending" | "popular" | "score" | "next" | "title";
export const SEASON_SORTS: { value: SeasonSort; label: string }[] = [
  { value: "trending", label: "Trending" },
  { value: "popular", label: "Most popular" },
  { value: "score", label: "Highest rated" },
  { value: "next", label: "Next episode" },
  { value: "title", label: "Title: A to Z" },
];
export const isSeasonSort = isOneOf(SEASON_SORTS.map(({ value }) => value));

/** "all", or an AniList `format`. */
export const FORMAT_FILTERS = [
  "all",
  "TV",
  "TV_SHORT",
  "MOVIE",
  "ONA",
  "OVA",
  "SPECIAL",
  "MUSIC",
].map((value) => ({
  value,
  label: value === "all" ? "All" : formatLabel(value)!,
}));
export const isFormatFilter = isOneOf(FORMAT_FILTERS.map(({ value }) => value));

export type AiringFilter = "all" | "airing" | "upcoming" | "finished";
export const AIRING_FILTERS: {
  value: AiringFilter;
  label: string;
  /** The AniList statuses it keeps; absent keeps everything. */
  statuses?: string[];
}[] = [
  { value: "all", label: "All" },
  { value: "airing", label: "Airing now", statuses: ["RELEASING", "HIATUS"] },
  {
    value: "upcoming",
    label: "Not out yet",
    statuses: ["NOT_YET_RELEASED"],
  },
  { value: "finished", label: "Finished", statuses: ["FINISHED"] },
];
export const isAiringFilter = isOneOf(AIRING_FILTERS.map(({ value }) => value));

/** AniList's airing statuses, short enough to sit on a poster. */
export const AIRING_STATUS_LABELS: Record<string, string> = {
  FINISHED: "Finished",
  RELEASING: "Airing",
  NOT_YET_RELEASED: "Not out yet",
  CANCELLED: "Cancelled",
  HIATUS: "On hiatus",
};

/**
 * How long a season or week has to stay selected before it's fetched, so
 * stepping through several doesn't spend the AniList budget on each.
 */
export const STEP_SETTLE_MS = 400;
