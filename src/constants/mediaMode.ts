/**
 * src/constants/mediaMode.ts
 *
 * Issho is two sites in one — issho.anime and issho.manga — and the navbar
 * wordmark flips between them. The current site is a device preference
 * (localStorage), not URL state: it applies to every page at once, the way a
 * theme would. See MediaModeProvider.
 */
import { isOneOf } from "../utils/enumGuard";
import type { MediaType } from "../types/database.types";

export const DEFAULT_MEDIA_MODE: MediaType = "anime";

/** The two sites, in the order the wordmark's menu lists them. */
export const MEDIA_MODE_OPTIONS: { value: MediaType; tagline: string }[] = [
  { value: "anime", tagline: "Shows, films and seasons you watch" },
  { value: "manga", tagline: "Manga, manhwa and one-shots you read" },
];

export const isMediaMode = isOneOf<MediaType>(
  MEDIA_MODE_OPTIONS.map((option) => option.value)
);

export const MEDIA_MODE_STORAGE_KEY = "issho.mediaMode";

/** Only anime airs on a schedule, so only its site links to the calendar. */
export const hasAiringCalendar = (mode: MediaType): boolean => mode === "anime";

/**
 * Pages that belong to one site: those showing one particular title, and the
 * airing calendar, which only anime has. Switching site from one of these
 * goes home rather than leaving the reader on a page of the site they just
 * left. `/entry/create` is not one: the composer simply follows the mode.
 */
export const isMediumSpecificPath = (pathname: string): boolean =>
  /^\/(anime|manga|series)\/[^/]+/.test(pathname) ||
  pathname === "/calendar" ||
  (/^\/entry\/[^/]+/.test(pathname) && pathname !== "/entry/create");
