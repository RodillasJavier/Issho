/**
 * src/hooks/useProfileListCards.ts
 *
 * A user's list as series-level cards: the list fetch, the metadata for any
 * series tracked with none of its seasons in the list, and the cards built
 * from both. Shared by the profile page and "Help me rate" so the two always
 * agree on what is in a list, and share one cache.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { fetchFranchises } from "../services/supabase/franchises";
import {
  buildProfileListCards,
  franchiseKeysNeedingMembers,
} from "../utils/listEntries";

interface UseProfileListCardsOptions {
  enabled?: boolean;
  /** How long a cached list is good for before mounting refetches it. */
  staleTime?: number;
}

export const useProfileListCards = (
  userId: string | undefined,
  { enabled = true, staleTime }: UseProfileListCardsOptions = {}
) => {
  const {
    data: listEntries,
    isLoading: listLoading,
    error: listError,
  } = useQuery({
    queryKey: userListQueryKey(userId),
    queryFn: () => fetchUserListEntries(userId!),
    enabled: enabled && !!userId,
    staleTime,
  });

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
    staleTime,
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
