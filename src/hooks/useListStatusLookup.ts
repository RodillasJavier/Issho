/**
 * src/hooks/useListStatusLookup.ts
 *
 * The viewer's own list status for any search result, read from the one
 * shared `userListQueryKey` fetch rather than a request per row. A series
 * shows its series-level row when there is one, else the status derived from
 * its seasons (`deriveSeriesStatus`, the same rule the profile list uses).
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { deriveSeriesStatus } from "../utils/listEntries";
import type { AnimeStatus } from "../types/database.types";
import type { FranchiseGroup } from "../utils/franchise";

export function useListStatusLookup(enabled = true) {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: userListQueryKey(user?.id),
    queryFn: () => fetchUserListEntries(user!.id),
    enabled: enabled && !!user,
    // Every list write invalidates this key, so opening the search needn't
    // refetch the whole list each time just to colour a few badges.
    staleTime: 5 * 60 * 1000,
  });

  return useMemo(() => {
    const byAnime = new Map<string, AnimeStatus>();
    const byFranchise = new Map<number, AnimeStatus>();
    for (const entry of data ?? []) {
      if (entry.kind === "anime") byAnime.set(entry.anime_id, entry.status);
      else byFranchise.set(entry.franchise_key, entry.status);
    }

    const statusOfAnime = (animeId: string): AnimeStatus | null =>
      byAnime.get(animeId) ?? null;

    const statusOfGroup = (group: FranchiseGroup): AnimeStatus | null => {
      if (group.members.length === 1) return statusOfAnime(group.members[0].id);
      if (group.franchiseKey != null) {
        const series = byFranchise.get(group.franchiseKey);
        if (series) return series;
      }
      const seasons = group.members
        .map((member) => byAnime.get(member.id))
        .filter((status): status is AnimeStatus => status != null);
      return seasons.length > 0 ? deriveSeriesStatus(seasons) : null;
    };

    return { statusOfAnime, statusOfGroup };
  }, [data]);
}
