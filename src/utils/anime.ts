/**
 * src/utils/anime.ts
 *
 * Small display-shaping helpers for anime rows, shared across the anime
 * browse/search/detail cards.
 */
import { formatLabel, printFormatLabel } from "../constants/animeFormat";
import { lengthLabel } from "../constants/mediaCopy";
import type { Anime, MediaType } from "../types/database.types";

/** Anime.genres is a comma-separated string; split it into a trimmed, non-empty list. */
export const splitGenres = (genres: string | null | undefined): string[] =>
  genres
    ?.split(",")
    .map((genre) => genre.trim())
    .filter(Boolean) ?? [];

/**
 * A title's detail page. The route prefix is the medium itself (`/anime/:id`,
 * `/manga/:id`); a row whose medium isn't known yet falls back to `/anime`,
 * and the page redirects to the canonical prefix once the row loads.
 */
export const animeDetailPath = (anime: {
  id: string;
  media_type?: MediaType;
}): string => `/${anime.media_type ?? "anime"}/${anime.id}`;

/** Every genre across a set of anime, without repeats — a series' genres. */
export const combinedGenres = (
  anime: (Pick<Anime, "genres"> | undefined)[]
): string[] => [...new Set(anime.flatMap((a) => splitGenres(a?.genres)))];

/** Join the parts of a meta line that are present with " · ". */
export const joinMeta = (
  parts: (string | number | null | undefined)[]
): string => parts.filter((part) => part != null && part !== "").join(" · ");

/**
 * One title's meta line: "TV · 2019 · 12 eps" for an anime, and
 * "2017 · Manga · 15 volumes" for a manga (whose year matters more than a
 * format that is nearly always "Manga"). Takes a stored row or one mapped
 * from AniList (`mapAniListToAnime`), so a title reads the same before and
 * after it's imported.
 */
export const titleMeta = (
  title: Partial<
    Pick<
      Anime,
      | "media_type"
      | "format"
      | "country_of_origin"
      | "year"
      | "episode_count"
      | "chapter_count"
      | "volume_count"
    >
  >
): string =>
  title.media_type === "manga"
    ? joinMeta([title.year, printFormatLabel(title), lengthLabel(title)])
    : joinMeta([
        formatLabel(title.format),
        title.year,
        lengthLabel(title, true),
      ]);
