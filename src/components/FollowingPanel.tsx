/**
 * src/components/FollowingPanel.tsx
 *
 * Card in the feed's side column showing the signed-in user's friends and how
 * much they've posted this week. Links to the friends page.
 */
import { useQuery } from "@tanstack/react-query";
import { getFriends, getOtherProfile } from "../services/supabase/friendships";
import { plural } from "../constants/mediaCopy";
import { FeedSideCard } from "./FeedSideCard";
import { UserAvatar } from "./UserAvatar";

// #region Types
import type { Profile } from "../types/database.types";

interface FollowingPanelProps {
  userId: string;
  username: string;
  /** Friends' entries created in the last 7 days, for the headline stat. */
  recentActivityCount: number;
}
// #endregion

/** As many as fit beside the text on a phone. */
const MAX_AVATARS = 3;

// #region Component Logic
export const FollowingPanel = ({
  userId,
  username,
  recentActivityCount,
}: FollowingPanelProps) => {
  const { data: friendships } = useQuery({
    queryKey: ["friends", userId],
    queryFn: () => getFriends(userId),
    staleTime: 60_000,
  });

  const friends: Profile[] | undefined = friendships
    ?.map((f) => getOtherProfile(f, userId))
    .filter((profile): profile is Profile => !!profile);
  // #endregion

  // #region Render
  return (
    <FeedSideCard
      to={`/profile/${username}/friends`}
      eyebrow={friends ? `Following · ${friends.length}` : "Following"}
      title={
        friends?.length === 0 ? (
          "Find friends"
        ) : recentActivityCount > 0 ? (
          <>
            <span className="text-rose-300">
              {plural(recentActivityCount, "new entry", "new entries")}
            </span>{" "}
            this week
          </>
        ) : (
          "Nothing new this week"
        )
      }
    >
      <span aria-hidden className="flex shrink-0 -space-x-2">
        {friends?.slice(0, MAX_AVATARS).map((friend) => (
          <span
            key={friend.id}
            className="rounded-full ring-[3px] ring-neutral-950"
          >
            <UserAvatar
              username={friend.username}
              avatarUrl={friend.avatar_url}
              size="sm"
              linkToProfile={false}
            />
          </span>
        ))}
      </span>
    </FeedSideCard>
  );
  // #endregion Render
};
// #endregion
