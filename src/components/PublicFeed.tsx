/**
 * src/components/PublicFeed.tsx
 *
 * The logged-out feed. Issho is relationship-based, so visitors without a
 * session get a genuinely anonymous window onto recent activity rather than
 * a global one: the rows come from the get_public_feed RPC, whose return
 * type has no user_id and which never joins profiles, so no author identity
 * reaches the browser at all. There is nothing here to un-hide in devtools —
 * that is the point, and it's why this is a separate component from
 * EntryList rather than a flag on it. It shares EntryList's cards/list
 * layout toggle (useFeedView), so the choice carries across signing in.
 */
import { useQuery } from "@tanstack/react-query";
import { EntryCollection, FeedSectionHeader } from "./EntryCollection";
import { EmptyFeedState } from "./EntryList";
import { FeaturedEntry } from "./FeaturedEntry";
import { FeedSkeleton } from "./FeedSkeleton";
import { useFeedView } from "../hooks/useFeedView";
import { useMediaMode } from "../hooks/useMediaMode";
import {
  fetchPublicFeed,
  publicEntriesQueryKey,
} from "../services/supabase/entries";

const FEATURED_COUNT = 5;

export const PublicFeed = () => {
  const [view, setView] = useFeedView();
  const { mode } = useMediaMode();
  const {
    data: entries,
    error,
    isLoading,
  } = useQuery({
    queryKey: publicEntriesQueryKey(mode),
    queryFn: () => fetchPublicFeed(mode),
  });

  if (isLoading) {
    return <FeedSkeleton view={view} />;
  }

  if (error) {
    return <div>Error loading entries: {error.message}</div>;
  }

  if (!entries || entries.length === 0) {
    return (
      <EmptyFeedState
        title="Nothing here yet"
        subtitle="Sign in to follow friends and see their activity."
        ctaHref="/signin"
        ctaLabel="Sign in"
      />
    );
  }

  const featuredEntries = entries.slice(0, FEATURED_COUNT);
  const featuredKey = featuredEntries.map((entry) => entry.id).join(",");

  return (
    <div className="flex flex-col gap-6">
      <FeaturedEntry key={featuredKey} entries={featuredEntries} />

      <FeedSectionHeader
        title="Recent activity"
        count={entries.length}
        view={view}
        onViewChange={setView}
      />

      <EntryCollection entries={entries} view={view} />
    </div>
  );
};
