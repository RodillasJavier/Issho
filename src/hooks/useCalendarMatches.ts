/**
 * src/hooks/useCalendarMatches.ts
 *
 * Matches the calendar's AniList titles to Issho's catalog and the viewer's
 * list, from the two shared queries every search surface already uses — never
 * a request per row.
 */
import { useMemo } from "react";
import { useAnimeCatalog } from "./useAnimeCatalog";
import { useListStatusLookup } from "./useListStatusLookup";
import { groupAnimeByFranchise, type FranchiseGroup } from "../utils/franchise";
import type { AniListAiringEpisode } from "../services/anilistApi";
import type { Anime } from "../types/database.types";
import type { AnimeListEntry } from "../types/listEntry";

export interface CalendarMatches {
  /** The title's Issho row, or null when it hasn't been imported. */
  animeOf: (anilistId: number) => Anime | null;
  /** The viewer's own list entry for the title. */
  entryOf: (anilistId: number) => AnimeListEntry | null;
  /** Whether an airing show belongs in My shows. */
  isMine: (media: AniListAiringEpisode["media"]) => boolean;
  /** False until both queries are in; the answers above are blank till then. */
  isLoaded: boolean;
  failed: boolean;
  retry: () => void;
}

export function useCalendarMatches(enabled = true): CalendarMatches {
  const catalog = useAnimeCatalog(enabled);
  const list = useListStatusLookup(enabled);
  const { entryOfAnime, statusOfSeries } = list;

  const byAnilistId = useMemo(() => {
    const index = new Map<number, { anime: Anime; group: FranchiseGroup }>();
    for (const group of groupAnimeByFranchise(catalog.data ?? [])) {
      for (const anime of group.members) {
        if (anime.anilist_id != null) {
          index.set(anime.anilist_id, { anime, group });
        }
      }
    }
    return index;
  }, [catalog.data]);

  const animeOf = (anilistId: number) =>
    byAnilistId.get(anilistId)?.anime ?? null;

  const entryOf = (anilistId: number) => {
    const anime = animeOf(anilistId);
    return anime && entryOfAnime(anime.id);
  };

  // The season's own status decides when it has one; otherwise the series'
  // does, so a new season of a show you follow turns up without being added.
  const isMine = (media: AniListAiringEpisode["media"]): boolean => {
    const own = entryOf(media.id);
    if (own) return own.status === "watching";

    // A season nobody has imported yet finds its series through the season
    // before it.
    const relatedIds = byAnilistId.has(media.id)
      ? [media.id]
      : media.relations.edges
          .filter(({ relationType }) => relationType === "PREQUEL")
          .map(({ node }) => node.id);
    return relatedIds.some((id) => {
      const group = byAnilistId.get(id)?.group;
      return !!group && statusOfSeries(group) === "watching";
    });
  };

  return {
    animeOf,
    entryOf,
    isMine,
    isLoaded: catalog.data !== undefined && list.isLoaded,
    failed: catalog.isLoadingError || list.isLoadingError,
    retry: () => {
      if (catalog.isLoadingError) void catalog.refetch();
      if (list.isLoadingError) void list.refetch();
    },
  };
}
