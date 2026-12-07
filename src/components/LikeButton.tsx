/**
 * src/components/LikeButton.tsx
 *
 * Component for liking or disliking an entry. Signed-in visitors get live
 * counts and their own vote state from a direct `votes` query (RLS-gated to
 * `authenticated`, so it's disabled entirely for anon rather than firing and
 * silently coming back empty). Anon visitors have no vote of their own to
 * show, but the counts themselves aren't identifying — they fall back to
 * `likesCount`/`dislikesCount`, the aggregates the entry fetch (get_public_entry)
 * already computed, so the number here matches what the public feed shows.
 *
 * Wording depends on the entry type (`getReactionLabels`): reviews ask
 * "Agree with this review?", other types get icon-only thumbs. Rendered as the
 * footer of the entry page's author's-take card.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { getVotes, castVote } from "../services/supabase/votes";
import {
  applyVoteToEntriesCache,
  entriesQueryKey,
} from "../services/supabase/entries";
import { getReactionLabels } from "../constants/entryTypes";
import { cn, focusRing } from "../styles/tokens";
import type { Entry, EntryType } from "../types/database.types";

// #region Types
interface LikeButtonProps {
  entryId: string;
  entryType: EntryType;
  /** Aggregated counts from the entry fetch, used only when signed out. */
  likesCount?: number;
  dislikesCount?: number;
}
// #endregion Types

// #region Component Logic
export const LikeButton = ({
  entryId,
  entryType,
  likesCount,
  dislikesCount,
}: LikeButtonProps) => {
  const { user } = useAuth();

  const queryClient = useQueryClient();

  const {
    data: votes,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["votes", entryId],
    queryFn: () => getVotes(entryId),
    enabled: !!user,
  });

  const userVote = votes?.find((v) => v.user_id === user?.id)?.vote ?? null;

  const { mutate, isPending } = useMutation({
    mutationFn: (voteValue: 1 | -1) => {
      if (!user) {
        throw new Error("You must be logged in to vote!");
      }
      return castVote(entryId, user.id, voteValue);
    },
    onSuccess: async (nextVote) => {
      const freshVotes = await getVotes(entryId);
      queryClient.setQueryData(["votes", entryId], freshVotes);

      // Keep the cached feed list's counts in sync so navigating back
      // shows the up-to-date numbers instead of the stale initial fetch.
      queryClient.setQueryData<Entry[]>(entriesQueryKey(user?.id), (old) =>
        applyVoteToEntriesCache(old, entryId, userVote, nextVote)
      );
    },
  });
  // #endregion Component Logic

  // #region Render
  if (error) {
    console.error(error);
    return <p className="text-sm text-danger">Couldn't load reactions.</p>;
  }

  const labels = getReactionLabels(entryType);
  const likes = user
    ? votes?.filter((v) => v.vote === 1).length || 0
    : (likesCount ?? 0);
  const dislikes = user
    ? votes?.filter((v) => v.vote === -1).length || 0
    : (dislikesCount ?? 0);

  const buttonClasses = (active: boolean) =>
    cn(
      "flex h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
      focusRing,
      active
        ? "border-accent-line/50 bg-accent/10 text-accent-text-hover"
        : "border-line bg-surface text-content-muted hover:border-line-strong hover:text-content"
    );

  const buttons = [
    { value: 1 as const, label: labels.up, Icon: ThumbsUp, count: likes },
    {
      value: -1 as const,
      label: labels.down,
      Icon: ThumbsDown,
      count: dislikes,
    },
  ];

  return (
    <div>
      <p className="mb-2.5 text-sm text-content-muted">{labels.prompt}</p>
      <div className="grid grid-cols-2 gap-2">
        {buttons.map(({ value, label, Icon, count }) => (
          <button
            key={value}
            type="button"
            aria-pressed={Number(userVote) === value}
            // Named explicitly so icon-only thumbs have a label, and so a
            // signed-out screen reader hears why the button is dimmed (the
            // `title` tooltip isn't announced).
            aria-label={`${label}, ${isLoading ? "loading" : count}${user ? "" : " (sign in to react)"}`}
            disabled={!user || isPending || isLoading}
            title={!user ? "Sign in to react" : label}
            className={buttonClasses(Number(userVote) === value)}
            onClick={() => mutate(value)}
          >
            <Icon className="size-4" aria-hidden="true" />
            {labels.showText && label}
            <span className="font-mono text-content-subtle">
              {isLoading ? "–" : count}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
// #endregion Render
