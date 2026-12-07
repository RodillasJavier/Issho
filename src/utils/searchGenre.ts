/**
 * src/utils/searchGenre.ts
 *
 * Narrowing /search's results to one genre chip. Local hits keep only their
 * members in the genre (a series stays while any matched season qualifies);
 * AniList hits go by AniList's own genre list.
 */
import { splitGenres } from "./anime";
import type { LocalSearchResult } from "../hooks/useAnimeSearch";
import type { AniListMedia } from "../services/anilistApi";
import type { Anime } from "../types/database.types";

export const hasGenre = (anime: Anime, genre: string): boolean =>
  splitGenres(anime.genres).includes(genre);

export const localResultsInGenre = (
  results: LocalSearchResult[],
  genre: string
): LocalSearchResult[] =>
  results.flatMap(({ group, matched }) => {
    const inGenre = matched.filter((anime) => hasGenre(anime, genre));
    return inGenre.length > 0 ? [{ group, matched: inGenre }] : [];
  });

export const remoteResultsInGenre = (
  results: AniListMedia[],
  genre: string
): AniListMedia[] => results.filter((media) => media.genres.includes(genre));
