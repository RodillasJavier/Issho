/**
 * src/hooks/useRatedComparisons.ts
 *
 * Everything the signed-in user has scored that "Help me rate" can compare a
 * target against, built from the same cards as their profile. Only titles of
 * the target's own medium: a manga is weighed against manga.
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { ANIME_METADATA_STALE_TIME } from "./useFranchiseMembers";
import { useProfileListCards } from "./useProfileListCards";
import { useRatingScale } from "./useRatingScale";
import { USER_LIST_STALE_TIME } from "../services/supabase/userLists";
import { fetchFranchiseGenres } from "../services/supabase/franchises";
import { cardsForView } from "../utils/listEntries";
import { toRatedComparisons } from "../utils/helpMeRate";
import type { RatedComparison, RateTarget } from "../utils/helpMeRate";

/**
 * @param rateTarget what is being rated, or undefined when nothing is
 * @returns the comparisons, or undefined until they are known (signed out,
 *   no target, the list or the viewer's scale still loading, or the list
 *   failed to load)
 */
export const useRatedComparisons = (
  rateTarget: RateTarget | undefined
): RatedComparison[] | undefined => {
  const { user } = useAuth();
  const { scale, pending: scalePending } = useRatingScale();
  const enabled = !!user && !!rateTarget;

  const { listEntries, franchises, franchisesLoading, seriesCards } =
    useProfileListCards(user?.id, rateTarget?.media ?? "anime", {
      enabled,
      staleTime: USER_LIST_STALE_TIME,
    });

  // A series with none of its seasons in the list has no genres of its own.
  const genrelessKeys = seriesCards
    .filter((card) => card.seasons.length === 0)
    .map((card) => card.franchiseKey!)
    .sort((a, b) => a - b);

  const { data: genreRows, isLoading: genresLoading } = useQuery({
    queryKey: ["franchiseGenres", genrelessKeys],
    queryFn: () => fetchFranchiseGenres(genrelessKeys),
    enabled: enabled && genrelessKeys.length > 0,
    staleTime: ANIME_METADATA_STALE_TIME,
  });

  if (
    !enabled ||
    scalePending ||
    !listEntries ||
    franchisesLoading ||
    genresLoading
  ) {
    return undefined;
  }
  return toRatedComparisons(
    cardsForView(seriesCards, "all"),
    rateTarget,
    scale,
    {
      franchises,
      genreRows,
    }
  );
};
