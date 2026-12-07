/**
 * src/api/animeSearch.ts
 *
 * Anime search against the AniList API. Local search happens in-memory over
 * the already-loaded `["anime"]` list, so there's no DB search here.
 */
import { searchAnime as searchAniList } from "../services/anilistApi";
import type { AniListMedia } from "../services/anilistApi";

const SEARCH_PAGE_SIZE = 10;

/**
 * Search anime from the AniList API, in a single attempt.
 *
 * Deliberately not wrapped in `withRetry`: that sleeps out a 429 silently,
 * which leaves the search UI spinning with no explanation. Here a rate limit
 * surfaces as `AniListRateLimitError`, so the caller's query can say why the
 * AniList half is late and retry after `retryAfterSec` itself.
 *
 * @param query search string
 * @returns Array of AniListMedia objects matching the query
 */
export const searchAnimeFromAniList = (
  query: string
): Promise<AniListMedia[]> => searchAniList(query, SEARCH_PAGE_SIZE);
