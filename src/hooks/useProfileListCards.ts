/**
 * src/hooks/useProfileListCards.ts
 *
 * One site's half of a user's list as series-level cards: the list fetch
 * (both sites, one cache), narrowed to the medium asked for, the series-level
 * metadata for every series in it, and the cards built from both. Shared by
 * the profile page and "Help me rate" so the two always agree on what is in a
 * list, and share one cache.
 */
import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { fetchFranchises } from "../services/supabase/franchises";
import { ANIME_METADATA_STALE_TIME } from "./useFranchiseMembers";
import {
  buildProfileListCards,
  listEntriesForMedia,
  seriesFranchiseKeys,
} from "../utils/listEntries";
import type { MediaType } from "../types/database.types";

interface UseProfileListCardsOptions {
  enabled?: boolean;
  /** How long a cached list is good for before mounting refetches it. */
  staleTime?: number;
}

/**
 * @param userId whose list
 * @param media the site to narrow it to: a display filter over rows the
 *   viewer could already read, never a privacy boundary
 */
export const useProfileListCards = (
  userId: string | undefined,
  media: MediaType,
  { enabled = true, staleTime }: UseProfileListCardsOptions = {}
) => {
  const {
    data: allListEntries,
    isLoading: listLoading,
    error: listError,
  } = useQuery({
    queryKey: userListQueryKey(userId),
    queryFn: () => fetchUserListEntries(userId!),
    enabled: enabled && !!userId,
    staleTime,
  });
  // One fetch holds both sites' entries; everything below sees this site's.
  const listEntries = useMemo(
    () => allListEntries && listEntriesForMedia(allListEntries, media),
    [allListEntries, media]
  );

  // What a series is called and pictured with depends on all its members, not
  // just the ones in this list. The franchises view derives that in SQL, so
  // this is one small row per series rather than every member anime.
  const franchiseKeys = useMemo(
    () => seriesFranchiseKeys(listEntries ?? []),
    [listEntries]
  );

  const {
    data: franchises,
    isLoading,
    isPlaceholderData,
  } = useQuery({
    queryKey: ["franchises", franchiseKeys],
    queryFn: () => fetchFranchises(franchiseKeys),
    enabled: enabled && franchiseKeys.length > 0,
    // Public metadata that only changes on import; without a stale time every
    // switch back from the manga site (where there are no keys) refetches.
    staleTime: staleTime ?? ANIME_METADATA_STALE_TIME,
    // Adding or removing one title changes the key; without this every other
    // series would lose its name and cover until the new set arrived.
    placeholderData: keepPreviousData,
  });

  const seriesCards = useMemo(
    () => buildProfileListCards(listEntries ?? [], franchises ?? []),
    [listEntries, franchises]
  );

  return {
    listEntries,
    listLoading,
    listError,
    franchises,
    // Placeholder rows only mean "loading" while there are keys to load: a
    // manga list has none, so its query never runs to replace them.
    franchisesLoading:
      franchiseKeys.length > 0 && (isLoading || isPlaceholderData),
    // The cards' titles (so search and sort) are settled once this is true.
    franchisesSettled:
      franchiseKeys.length === 0 ||
      (franchises !== undefined && !isPlaceholderData),
    seriesCards,
  };
};
