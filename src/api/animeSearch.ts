/**
 * src/api/animeSearch.ts
 *
 * Title search against the AniList API, for one of Issho's two sites. Local
 * search happens in-memory over the already-loaded catalog, so there's no DB
 * search here.
 */
import { searchMedia } from "../services/anilistApi";
import type { AniListMedia } from "../services/anilistApi";
import type { MediaType } from "../types/database.types";
import { ANILIST_MEDIA_TYPE } from "./animeMapping";

/**
 * Query key for one AniList search. The site is part of it: the same term
 * finds different titles on the anime and manga sites.
 */
export const anilistSearchQueryKey = (term: string, mediaType: MediaType) =>
  ["anilistSearch", mediaType, term] as const;

const SEARCH_PAGE_SIZE = 10;

/**
 * Search AniList for anime or manga, in a single attempt.
 *
 * Deliberately not wrapped in `withRetry`: that sleeps out a 429 silently,
 * which leaves the search UI spinning with no explanation. Here a rate limit
 * surfaces as `AniListRateLimitError`, so the caller's query can say why the
 * AniList half is late and retry after `retryAfterSec` itself.
 *
 * @param query search string
 * @param mediaType which site is searching
 * @returns Array of AniListMedia objects matching the query
 */
export const searchAnimeFromAniList = (
  query: string,
  mediaType: MediaType
): Promise<AniListMedia[]> =>
  searchMedia(query, ANILIST_MEDIA_TYPE[mediaType], SEARCH_PAGE_SIZE);
