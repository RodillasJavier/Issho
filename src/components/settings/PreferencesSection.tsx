/**
 * src/components/settings/PreferencesSection.tsx
 *
 * How Issho looks to you. For now, that is the rating scale.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { StarIcon } from "lucide-react";
import { RATING_SCALE_IDS, RATING_SCALES } from "../../constants/ratingScale";
import {
  profileQueryKey,
  updateProfile,
} from "../../services/supabase/profiles";
import type { Profile, RatingScale } from "../../types/database.types";
import { formatScore } from "../../utils/score";
import { text } from "../../styles/tokens";
import { Banner } from "../ui/Banner";
import { Card } from "../ui/Card";
import { RadioRow } from "../ui/RadioRow";

/** Lands between steps on the coarser scales, so the rows show the rounding. */
const EXAMPLE_SCORE = 87;

interface PreferencesSectionProps {
  profile: Profile;
  userId: string;
}

export function PreferencesSection({
  profile,
  userId,
}: PreferencesSectionProps) {
  const queryClient = useQueryClient();

  const saveScale = useMutation({
    mutationFn: (rating_scale: RatingScale) =>
      updateProfile(userId, { rating_scale }),
    // Every rating on screen reads its scale from this one cached row.
    onSuccess: async (updated) => {
      // A refetch that read the row before this save must not land after it.
      await queryClient.cancelQueries({ queryKey: profileQueryKey(userId) });
      queryClient.setQueryData(profileQueryKey(userId), updated);
    },
  });

  const selected = saveScale.isPending
    ? saveScale.variables
    : profile.rating_scale;

  const select = (scale: RatingScale) => {
    // One save at a time, so two quick picks can't land out of order.
    if (saveScale.isPending || scale === selected) return;
    saveScale.mutate(scale);
  };

  return (
    <Card
      title="Rating scale"
      description="The scale you rate on. Everyone's ratings are shown to you in it too."
    >
      <div className="space-y-4">
        {saveScale.isError && (
          <Banner message="Could not save your rating scale. Try again." />
        )}

        <div
          role="radiogroup"
          aria-label="Rating scale"
          aria-busy={saveScale.isPending}
          className="space-y-2"
        >
          {RATING_SCALE_IDS.map((scale) => {
            const { label, description, max } = RATING_SCALES[scale];
            return (
              <RadioRow
                key={scale}
                checked={scale === selected}
                onSelect={() => select(scale)}
                label={label}
                description={description}
                trailing={
                  <span className="flex items-center gap-2 font-mono text-sm font-semibold text-yellow-400">
                    <StarIcon className="size-3.5 fill-current" aria-hidden />
                    <span>
                      {formatScore(EXAMPLE_SCORE, scale)}
                      <span className="font-medium text-zinc-500">/{max}</span>
                    </span>
                  </span>
                }
              />
            );
          })}
        </div>

        <p className={text.body}>
          Saved as soon as you pick. The examples show the same rating in each
          scale. Your existing ratings are kept exactly and only shown
          differently.
        </p>
      </div>
    </Card>
  );
}
