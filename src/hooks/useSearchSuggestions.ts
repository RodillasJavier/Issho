/**
 * src/hooks/useSearchSuggestions.ts
 *
 * Everything the navbar search's dropdown (and the mobile search sheet)
 * shows, as data: the browse genres, recent searches and friends' buzz for
 * an empty box; the "In Issho" and "From AniList" rows plus "See all
 * results" once something is typed. `options` is the flat, keyboard-
 * navigable order of the rows, so the input's ↑/↓/↵ handling and the panel's
 * rendering can't disagree about which row is which.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { useAnimeSearch } from "./useAnimeSearch";
import { useMediaMode } from "./useMediaMode";
import { useListStatusLookup } from "./useListStatusLookup";
import { useRecentSearches } from "./useRecentSearches";
import {
  entriesQueryKey,
  fetchEntriesWithCounts,
} from "../services/supabase/entries";
import { animeDetailPath } from "../utils/anime";
import { entriesForMedia } from "../utils/entryDisplay";
import { franchiseHero, groupHref, groupTitle } from "../utils/franchise";
import {
  buzzSuggestions,
  localSuggestion,
  remoteSuggestion,
  searchHref,
  type BuzzSuggestion,
  type LocalSuggestion,
  type RemoteSuggestion,
  type SearchSuggestion,
  type SeeAllSuggestion,
} from "../utils/searchSuggestions";

const MAX_LOCAL = 5;
const MAX_REMOTE = 4;
const MAX_BROWSE_GENRES = 6;

export function useSearchSuggestions({
  query,
  settledQuery,
  enabled,
}: {
  query: string;
  settledQuery: string;
  /** Whether the dropdown/sheet is open — nothing is fetched until it is. */
  enabled: boolean;
}) {
  const { user } = useAuth();
  const { mode } = useMediaMode();
  const search = useAnimeSearch({ query, settledQuery, enabled });
  const { statusOfAnime, statusOfGroup } = useListStatusLookup(enabled);
  const { recent, remember } = useRecentSearches();

  // Same viewer-scoped fetch (and cache entry) as the home feed, so opening
  // the search on the home page costs nothing.
  const { data: entries } = useQuery({
    queryKey: entriesQueryKey(user?.id),
    queryFn: fetchEntriesWithCounts,
    enabled: enabled && !!user && !search.isSearching,
    // Posting/voting invalidates it; opening the search shouldn't refetch the
    // whole feed each time just for three "buzzing" rows.
    staleTime: 5 * 60 * 1000,
  });

  const buzz = useMemo<BuzzSuggestion[]>(() => {
    if (!user || !entries) return [];
    // The feed fetch spans both sites; only this one's titles are buzzing here.
    const siteEntries = entriesForMedia(entries, mode);
    return buzzSuggestions(siteEntries, user.id, (anime) => {
      const group = search.groupByAnimeId.get(anime.id);
      return group
        ? {
            title: groupTitle(group),
            href: groupHref(group),
            coverUrl: franchiseHero(group.members).coverUrl,
            status: statusOfGroup(group),
          }
        : {
            title: anime.name,
            href: animeDetailPath(anime),
            coverUrl: anime.cover_image_url,
            status: statusOfAnime(anime.id),
          };
    });
  }, [
    user,
    entries,
    mode,
    search.groupByAnimeId,
    statusOfGroup,
    statusOfAnime,
  ]);

  const local = useMemo<LocalSuggestion[]>(
    () =>
      search.localResults
        .slice(0, MAX_LOCAL)
        .map(({ group }) => localSuggestion(group, statusOfGroup(group))),
    [search.localResults, statusOfGroup]
  );

  const remote = useMemo<RemoteSuggestion[]>(
    () => search.remoteResults.slice(0, MAX_REMOTE).map(remoteSuggestion),
    [search.remoteResults]
  );

  const seeAll: SeeAllSuggestion | null = search.isSearching
    ? { kind: "seeAll", id: "see-all", href: searchHref(search.trimmedQuery) }
    : null;

  // Mirrors what the panel renders: buzz rows for an empty box, nothing while
  // the catalog loads (only skeletons are on screen), then the results.
  const options: SearchSuggestion[] = !seeAll
    ? buzz
    : search.isLoading
      ? []
      : [...local, ...remote, seeAll];

  return {
    search,
    browseGenres: search.genres.slice(0, MAX_BROWSE_GENRES),
    recent,
    remember,
    buzz,
    local,
    remote,
    seeAll,
    options,
    /** Spinner in the search icon: local results or AniList in flight. */
    loading: search.isSearching && (search.isLoading || search.remotePending),
  };
}

export type SearchSuggestionsModel = ReturnType<typeof useSearchSuggestions>;
