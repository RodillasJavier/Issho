/**
 * src/hooks/useProfileListCards.ts
 *
 * One site's half of a user's list as series-level cards: the list fetch
 * (both sites, one cache), narrowed to the medium asked for, the metadata for
 * any series tracked with none of its seasons in the list, and the cards
 * built from both. Shared by the profile page and "Help me rate" so the two
 * always agree on what is in a list, and share one cache.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { fetchFranchises } from "../services/supabase/franchises";
import { ANIME_METADATA_STALE_TIME } from "./useFranchiseMembers";
import {
  buildProfileListCards,
  franchiseKeysNeedingMembers,
  listEntriesForMedia,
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

  // Series tracked with none of their seasons in the list carry no metadata of
  // their own. The franchises view derives title/art/year span in SQL, so this
  // is one small row per series rather than every member anime.
  const orphanFranchiseKeys = useMemo(
    () => franchiseKeysNeedingMembers(listEntries ?? []),
    [listEntries]
  );

  const { data: orphanFranchises, isLoading: orphansLoading } = useQuery({
    queryKey: ["franchises", orphanFranchiseKeys],
    queryFn: () => fetchFranchises(orphanFranchiseKeys),
    enabled: enabled && orphanFranchiseKeys.length > 0,
    // Public metadata that only changes on import; without a stale time every
    // switch back from the manga site (where there are no keys) refetches.
    staleTime: staleTime ?? ANIME_METADATA_STALE_TIME,
  });

  const seriesCards = useMemo(
    () => buildProfileListCards(listEntries ?? [], orphanFranchises ?? []),
    [listEntries, orphanFranchises]
  );

  return {
    listEntries,
    listLoading,
    listError,
    orphanFranchiseKeys,
    orphanFranchises,
    orphansLoading,
    seriesCards,
  };
};
