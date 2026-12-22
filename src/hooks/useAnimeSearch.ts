/**
 * src/hooks/useAnimeSearch.ts
 *
 * The catalog search behind both the navbar dropdown and /search: instant
 * in-memory matches over the local catalog, grouped by franchise, plus
 * debounced AniList results for titles Issho doesn't have yet. It searches
 * one site at a time: the current media mode narrows both halves.
 *
 * AniList is a third-party API this app calls straight from the browser, so
 * it's only ever queried for signed-in visitors, on the settled (debounced)
 * text, min-length gated and cached per term — keystrokes never fan out into
 * API calls, and anonymous sessions never reach AniList through this app.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { useMediaMode } from "./useMediaMode";
import {
  animeCatalogQueryKey,
  fetchAllAnime,
  ofMediaType,
} from "../services/supabase/anime";
import {
  anilistSearchQueryKey,
  searchAnimeFromAniList,
} from "../api/animeSearch";
import {
  AniListRateLimitError,
  type AniListMedia,
} from "../services/anilistApi";
import { groupAnimeByFranchise, type FranchiseGroup } from "../utils/franchise";
import { splitGenres } from "../utils/anime";
import type { Anime } from "../types/database.types";

// #region Types
export const MIN_REMOTE_QUERY_LENGTH = 2;
export const REMOTE_DEBOUNCE_MS = 400;

/** A rate-limited search is retried this many times before giving up. */
const MAX_RATE_LIMIT_RETRIES = 2;
/** AniList's Retry-After defaults to a minute; never make a search wait longer. */
const MAX_RETRY_DELAY_MS = 60_000;
const CATALOG_STALE_MS = 5 * 60 * 1000;

/**
 * One local hit: the franchise group it belongs to, plus which of that
 * group's members actually matched (in the group's year order). A group with
 * one member is a standalone title.
 */
export interface LocalSearchResult {
  group: FranchiseGroup;
  matched: Anime[];
}

interface UseAnimeSearchOptions {
  /** The live box text: local matching follows every keystroke. */
  query: string;
  /** The debounced text AniList is queried with. */
  settledQuery: string;
  /** False until the search UI is actually opened, so the catalog isn't
   * fetched on every page just because the navbar is there. */
  enabled?: boolean;
}
// #endregion Types

// #region Matching
/** Below this, a description/genre hit is noise ("na" is in half of them). */
const MIN_FULL_TEXT_QUERY_LENGTH = 3;

/** An anime with its searchable text lower-cased once per catalog load,
 * rather than on every keystroke (descriptions are long). */
interface SearchableAnime {
  anime: Anime;
  name: string;
  japanese: string;
  fullText: string;
}

const toSearchable = (anime: Anime): SearchableAnime => ({
  anime,
  name: anime.name.toLowerCase(),
  japanese: anime.name_japanese?.toLowerCase() ?? "",
  fullText: `${anime.description ?? ""}\n${anime.genres ?? ""}`.toLowerCase(),
});

/**
 * How well an anime matches, lower is better: title prefix, title substring,
 * Japanese title, then description/genre (only for longer queries). `null`
 * when it doesn't match. `query` is expected lower-cased.
 */
const matchRank = (entry: SearchableAnime, query: string): number | null => {
  if (entry.name.startsWith(query)) return 0;
  if (entry.name.includes(query)) return 1;
  if (entry.japanese.includes(query)) return 2;
  if (query.length < MIN_FULL_TEXT_QUERY_LENGTH) return null;
  if (entry.fullText.includes(query)) return 3;
  return null;
};
// #endregion Matching

export function useAnimeSearch({
  query,
  settledQuery,
  enabled = true,
}: UseAnimeSearchOptions) {
  const { user, initializing } = useAuth();
  const { mode } = useMediaMode();

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const remoteQuery = settledQuery.trim();
  const canSearchRemote = !initializing && !!user;
  const wantsRemote =
    canSearchRemote && remoteQuery.length >= MIN_REMOTE_QUERY_LENGTH;

  const catalog = useQuery<Anime[], Error>({
    queryKey: animeCatalogQueryKey,
    queryFn: fetchAllAnime,
    enabled,
    // Every import invalidates it, so there's no need to refetch the whole
    // catalog each time the search is opened.
    staleTime: CATALOG_STALE_MS,
  });
  // The navbar's search stays mounted on every page; while it's closed, skip
  // indexing the (possibly cached) catalog altogether. Everything below sees
  // only the current site's rows.
  const data = useMemo(
    () =>
      enabled && catalog.data ? ofMediaType(catalog.data, mode) : undefined,
    [enabled, catalog.data, mode]
  );

  const remote = useQuery<AniListMedia[], Error>({
    queryKey: anilistSearchQueryKey(remoteQuery, mode),
    queryFn: () => searchAnimeFromAniList(remoteQuery, mode),
    enabled: enabled && wantsRemote,
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, error) =>
      error instanceof AniListRateLimitError
        ? failureCount < MAX_RATE_LIMIT_RETRIES
        : failureCount < 1,
    retryDelay: (_, error) =>
      error instanceof AniListRateLimitError
        ? Math.min(error.retryAfterSec * 1000, MAX_RETRY_DELAY_MS)
        : 1000,
  });

  // Only AniList's answer for what's in the box now. During the debounce the
  // query still holds the previous term's hits, which must not be shown (or
  // folded into the local matches) as results for the new one.
  const remoteData = remoteQuery === trimmedQuery ? remote.data : undefined;

  const searchable = useMemo(() => (data ?? []).map(toSearchable), [data]);

  const allGroups = useMemo(() => groupAnimeByFranchise(data ?? []), [data]);

  const groupByAnimeId = useMemo(() => {
    const map = new Map<string, FranchiseGroup>();
    for (const group of allGroups) {
      for (const member of group.members) map.set(member.id, group);
    }
    return map;
  }, [allGroups]);

  const localByAnilistId = useMemo(() => {
    const map = new Map<number, Anime>();
    for (const anime of data ?? []) {
      if (anime.anilist_id != null) map.set(anime.anilist_id, anime);
    }
    return map;
  }, [data]);

  // Every genre present locally, most common first — the dropdown shows the
  // head of this list, /search sorts a copy alphabetically.
  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const anime of data ?? []) {
      for (const name of splitGenres(anime.genres)) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name]) => name);
  }, [data]);

  const localResults = useMemo<LocalSearchResult[]>(() => {
    if (!isSearching) return [];
    const needle = trimmedQuery.toLowerCase();

    const ranked = searchable
      .map((entry) => ({ anime: entry.anime, rank: matchRank(entry, needle) }))
      .filter((hit): hit is { anime: Anime; rank: number } => hit.rank !== null)
      // Array.prototype.sort is stable, so equal ranks keep newest-first.
      .sort((a, b) => a.rank - b.rank)
      .map((hit) => hit.anime);
    const matchedIds = new Set(ranked.map((anime) => anime.id));

    // AniList knows alternate titles Issho doesn't store (romaji, synonyms),
    // so a hit it returns that's already imported counts as a local match
    // too, after the text matches.
    for (const media of remoteData ?? []) {
      const local = localByAnilistId.get(media.id);
      if (local && !matchedIds.has(local.id)) {
        ranked.push(local);
        matchedIds.add(local.id);
      }
    }

    const results: LocalSearchResult[] = [];
    const emitted = new Set<string>();
    for (const anime of ranked) {
      const group = groupByAnimeId.get(anime.id);
      if (!group || emitted.has(group.groupKey)) continue;
      emitted.add(group.groupKey);
      results.push({
        group,
        matched: group.members.filter((member) => matchedIds.has(member.id)),
      });
    }
    return results;
  }, [
    searchable,
    groupByAnimeId,
    localByAnilistId,
    remoteData,
    isSearching,
    trimmedQuery,
  ]);

  // AniList hits Issho doesn't have yet.
  const remoteResults = useMemo<AniListMedia[]>(() => {
    if (!isSearching || !wantsRemote) return [];
    return (remoteData ?? []).filter(
      (media) => !localByAnilistId.has(media.id)
    );
  }, [remoteData, localByAnilistId, isSearching, wantsRemote]);

  // Whether what's in the box gets an AniList half at all.
  const searchesRemote =
    canSearchRemote && trimmedQuery.length >= MIN_REMOTE_QUERY_LENGTH;
  // Still waiting on AniList for what's in the box: either the debounce
  // hasn't settled on it yet, or the request is in flight.
  const remotePending =
    enabled &&
    searchesRemote &&
    (remoteQuery !== trimmedQuery || remote.isFetching);

  // Like `remoteData`, only about the term in the box now — not a failure
  // left over from the previous one during the debounce.
  const remoteCurrent = remoteQuery === trimmedQuery;
  const rateLimited =
    remoteCurrent &&
    (remote.failureReason instanceof AniListRateLimitError ||
      remote.error instanceof AniListRateLimitError);

  return {
    catalog: data,
    isLoading: catalog.isLoading,
    error: catalog.error,
    isSearching,
    trimmedQuery,
    genres,
    allGroups,
    groupByAnimeId,
    localResults,
    remoteResults,
    remotePending,
    rateLimited,
    /** AniList failed for a reason other than a rate limit (e.g. a 403 outage). */
    remoteFailed: remoteCurrent && remote.isError && !rateLimited,
    /** Signed out with enough typed that AniList would otherwise have been
     * searched. Waits on `initializing` so a signed-in visitor whose session
     * is still being looked up doesn't flash the signed-out hint. */
    showSignInHint:
      !initializing && !user && trimmedQuery.length >= MIN_REMOTE_QUERY_LENGTH,
    searchesRemote,
  };
}
