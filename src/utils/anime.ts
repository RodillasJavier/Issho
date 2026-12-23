/**
 * src/utils/anime.ts
 *
 * Small display-shaping helpers for anime rows, shared across the anime
 * browse/search/detail cards.
 */

/** Anime.genres is a comma-separated string; split it into a trimmed, non-empty list. */
export const splitGenres = (genres: string | null | undefined): string[] =>
  genres
    ?.split(",")
    .map((genre) => genre.trim())
    .filter(Boolean) ?? [];

/** "1 ep", "12 eps", or null when the count isn't known. */
export const episodesLabel = (
  episodes: number | null | undefined
): string | null =>
  episodes ? `${episodes} ${episodes === 1 ? "ep" : "eps"}` : null;

/** A " · "-separated meta line, skipping whatever is missing. */
export const joinMeta = (
  parts: (string | number | null | undefined)[]
): string => parts.filter((part) => part != null && part !== "").join(" · ");
