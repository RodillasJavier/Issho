/**
 * src/hooks/useListStatusLookup.ts
 *
 * The viewer's own list status for any search result, read from the one
 * shared `userListQueryKey` fetch rather than a request per row. A series
 * shows its series-level row when there is one, else the status derived from
 * its seasons (`deriveSeriesStatus`, the same rule the profile list uses).
 * `entryOfAnime` gives the season's own row, for surfaces that change it.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import {
  USER_LIST_STALE_TIME,
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { deriveSeriesStatus } from "../utils/listEntries";
import type { AnimeStatus } from "../types/database.types";
import type { AnimeListEntry } from "../types/listEntry";
import type { FranchiseGroup } from "../utils/franchise";

export function useListStatusLookup(enabled = true) {
  const { user } = useAuth();
  const { data, isLoadingError, refetch } = useQuery({
    queryKey: userListQueryKey(user?.id),
    queryFn: () => fetchUserListEntries(user!.id),
    enabled: enabled && !!user,
    staleTime: USER_LIST_STALE_TIME,
  });

  const lookup = useMemo(() => {
    const byAnime = new Map<string, AnimeListEntry>();
    const byFranchise = new Map<number, AnimeStatus>();
    for (const entry of data ?? []) {
      if (entry.kind === "anime") byAnime.set(entry.anime_id, entry);
      else byFranchise.set(entry.franchise_key, entry.status);
    }

    const entryOfAnime = (animeId: string): AnimeListEntry | null =>
      byAnime.get(animeId) ?? null;

    const statusOfAnime = (animeId: string): AnimeStatus | null =>
      byAnime.get(animeId)?.status ?? null;

    // A lone season counts as a series that may yet grow: having finished it
    // means being caught up.
    const statusOfSeries = (group: FranchiseGroup): AnimeStatus | null => {
      if (group.franchiseKey != null) {
        const series = byFranchise.get(group.franchiseKey);
        if (series) return series;
      }
      const seasons = group.members
        .map((member) => byAnime.get(member.id)?.status)
        .filter((status): status is AnimeStatus => status != null);
      return seasons.length > 0 ? deriveSeriesStatus(seasons) : null;
    };

    const statusOfGroup = (group: FranchiseGroup): AnimeStatus | null =>
      group.members.length === 1
        ? statusOfAnime(group.members[0].id)
        : statusOfSeries(group);

    // Whether any airing show could be one of theirs: a finished season counts,
    // since its series may get another (`deriveSeriesStatus`).
    const followsAny = (data ?? []).some(
      ({ status }) => status === "watching" || status === "completed"
    );

    return {
      entryOfAnime,
      statusOfAnime,
      statusOfGroup,
      statusOfSeries,
      followsAny,
    };
  }, [data]);

  return { ...lookup, isLoaded: data !== undefined, isLoadingError, refetch };
}
