/**
 * src/hooks/useRatingScale.ts
 *
 * The scale the viewer reads and enters ratings in. Every rating on screen
 * uses the viewer's scale, never its author's.
 */
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_RATING_SCALE } from "../constants/ratingScale";
import { getProfileById, profileQueryKey } from "../services/supabase/profiles";
import type { RatingScale } from "../types/database.types";
import { useAuth } from "./useAuth";

interface ViewerRatingScale {
  scale: RatingScale;
  /**
   * Whether `scale` is still a guess: the session or the viewer's profile
   * hasn't loaded. Hold the rating back until it settles, or someone on
   * another scale sees "9/10" flash before their own "87/100".
   */
  pending: boolean;
}

export const useRatingScale = (): ViewerRatingScale => {
  const { user, initializing } = useAuth();

  const { data: profile, isPending } = useQuery({
    queryKey: profileQueryKey(user?.id),
    queryFn: () => getProfileById(user!.id),
    enabled: !!user,
    // Every rating on the page mounts one of these. The navbar already keeps
    // this row fresh, so they only read it.
    staleTime: Infinity,
  });

  return {
    scale: profile?.rating_scale ?? DEFAULT_RATING_SCALE,
    pending: initializing || (!!user && isPending),
  };
};
