/**
 * src/components/EntryList.tsx
 *
 * Component that fetches and displays a list of recent entries with their
 * associated anime data: a featured entry beside a column of cards (following,
 * the airing calendar on the anime site, create entry) on the first page, the
 * page's entries as poster cards or rows (the `?view=` toggle in the header,
 * via useFeedView), and pagination. The All/Friends/You filter is owned by
 * Home (rendered in the page header) and passed in as a prop. Every entry is
 * fetched once and filter/pagination are applied client-side, so switching
 * tabs, pages or layouts never re-hits the network.
 *
 * Signed-in only. What the fetch returns is already limited by RLS to the
 * viewer's own entries plus their friends'; the client-side filtering below
 * splits that set into tabs and is not itself the privacy boundary. Logged-out
 * visitors get PublicFeed instead.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { EntryCollection, FeedSectionHeader } from "./EntryCollection";
import { FeaturedEntry } from "./FeaturedEntry";
import { FollowingPanel } from "./FollowingPanel";
import { CreateEntryCta } from "./CreateEntryCta";
import { AiringCalendarCard } from "./calendar/AiringCalendarCard";
import { FeedSkeleton } from "./FeedSkeleton";
import { Pagination } from "./ui/Pagination";
import {
  ACTIVITY_FILTERS,
  type ActivityFilter,
} from "../constants/activityFilters";
import { hasAiringCalendar } from "../constants/mediaMode";
import { useAuth } from "../hooks/useAuth";
import { useUrlPage } from "../hooks/useUrlPage";
import { useFeedView } from "../hooks/useFeedView";
import { useMediaMode } from "../hooks/useMediaMode";
import { entriesForMedia } from "../utils/entryDisplay";
import { getFriendIds } from "../services/supabase/friendships";
import { getProfileById, profileQueryKey } from "../services/supabase/profiles";
import {
  entriesQueryKey,
  fetchEntriesWithCounts,
} from "../services/supabase/entries";

const ENTRIES_PER_PAGE = 30;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const getWeekAgoTimestamp = (): number => Date.now() - WEEK_MS;

// #region Types
interface EntryListProps {
  filter: ActivityFilter;
}
// #endregion Types

export const EmptyFeedState = ({
  title,
  subtitle,
  ctaHref,
  ctaLabel,
}: {
  title: string;
  subtitle: string;
  ctaHref?: string;
  ctaLabel: string;
}) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center gap-6">
    <div>
      <div className="text-gray-400 text-lg mb-4">{title}</div>
      <div className="text-gray-500 text-sm max-w-md">{subtitle}</div>
    </div>

    {ctaHref && (
      <Link
        to={ctaHref}
        className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition font-semibold flex items-center gap-2"
      >
        {ctaLabel}
      </Link>
    )}
  </div>
);

// #region Component Logic
export const EntryList = ({ filter }: EntryListProps) => {
  const { user } = useAuth();
  const [view, setView] = useFeedView();
  const { mode } = useMediaMode();
  const hasCalendar = hasAiringCalendar(mode);

  const { data: profile } = useQuery({
    queryKey: profileQueryKey(user?.id),
    queryFn: () => getProfileById(user!.id),
    enabled: !!user,
  });

  const {
    data: fetchedEntries,
    error,
    isLoading,
  } = useQuery({
    queryKey: entriesQueryKey(user?.id),
    queryFn: fetchEntriesWithCounts,
    enabled: !!user,
  });
  // The fetch spans both sites; the feed, its filters and the sidebar stat
  // all count this site's entries only.
  const allEntries = useMemo(
    () => fetchedEntries && entriesForMedia(fetchedEntries, mode),
    [fetchedEntries, mode]
  );

  const { data: friendIds, isLoading: isFriendIdsLoading } = useQuery({
    queryKey: ["friendIds", user?.id],
    queryFn: getFriendIds,
    enabled: !!user,
  });

  // `undefined` until everything the active filter needs has loaded, so
  // useUrlPage doesn't clamp a `?page=` from the URL against an empty list.
  const filteredEntries = useMemo(() => {
    if (!allEntries || !user) return undefined;
    if (filter === "mine") {
      return allEntries.filter((entry) => entry.user_id === user.id);
    }
    if (filter === "friends") {
      return friendIds
        ? allEntries.filter((entry) => friendIds.includes(entry.user_id))
        : undefined;
    }
    // allEntries is already RLS-scoped to the viewer + their friends, so
    // "all" needs no further client-side filtering.
    return allEntries;
  }, [allEntries, filter, user, friendIds]);

  const {
    pageNumber,
    pageCount,
    pageItems: entries,
    goPrev,
    goNext,
  } = useUrlPage(filteredEntries, ENTRIES_PER_PAGE);

  // Friends' entries from the last 7 days, for FollowingPanel's headline stat
  const recentActivityCount = useMemo(() => {
    if (!allEntries || !friendIds) return 0;
    const since = getWeekAgoTimestamp();
    return allEntries.filter(
      (entry) =>
        friendIds.includes(entry.user_id) &&
        new Date(entry.created_at).getTime() >= since
    ).length;
  }, [allEntries, friendIds]);
  // #endregion Component Logic

  // #region Render
  const renderEmptyState = () => {
    if (filter === "friends" && isFriendIdsLoading) {
      return <div>Loading entries...</div>;
    }

    if (filter === "friends" && pageNumber === 0) {
      return (
        <EmptyFeedState
          title="No activity yet from your friends"
          subtitle="Add friends to see their activity here!"
          ctaHref={profile ? `/profile/${profile.username}/friends` : undefined}
          ctaLabel="Find Friends"
        />
      );
    }

    if (filter === "mine" && pageNumber === 0) {
      return (
        <EmptyFeedState
          title="You haven't posted anything yet"
          subtitle="Reviews, ratings, and status updates you post will show up here."
          ctaHref="/entry/create"
          ctaLabel="Create your first entry"
        />
      );
    }

    if (filter === "all" && pageNumber === 0) {
      return (
        <EmptyFeedState
          title="Nothing here yet"
          subtitle="Your feed is made up of your own entries and your friends'. Add a few friends or post something to get it started."
          ctaHref={profile ? `/profile/${profile.username}/friends` : undefined}
          ctaLabel="Find Friends"
        />
      );
    }

    return (
      <div className="text-gray-400 text-center py-8">No entries found</div>
    );
  };

  if (isLoading) {
    return <FeedSkeleton sideCards={hasCalendar ? 3 : 2} view={view} />;
  }

  if (error) {
    return <div>Error loading entries: {error.message}</div>;
  }

  // `entries` is just this page; the header counts the whole filtered list.
  const totalEntries = filteredEntries?.length ?? 0;
  const featuredEntries = entries.slice(0, 5);
  // Keying on the actual entry ids (rather than relying on array identity,
  // which changes on every render via .slice()) lets the carousel remount
  // and reset its rotation only when the underlying entries truly change.
  const featuredKey = featuredEntries.map((e) => e.id).join(",");

  return (
    <div className="flex flex-col gap-6">
      {!entries || entries.length === 0 ? (
        renderEmptyState()
      ) : (
        <>
          {pageNumber === 0 &&
            (user && profile ? (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.85fr)]">
                <FeaturedEntry key={featuredKey} entries={featuredEntries} />

                <div className="grid auto-rows-fr gap-4">
                  <FollowingPanel
                    userId={user.id}
                    username={profile.username}
                    recentActivityCount={recentActivityCount}
                  />
                  {hasCalendar && <AiringCalendarCard />}
                  <CreateEntryCta />
                </div>
              </div>
            ) : (
              <FeaturedEntry key={featuredKey} entries={featuredEntries} />
            ))}

          <FeedSectionHeader
            title={
              ACTIVITY_FILTERS.find((f) => f.value === filter)?.label ??
              "Activity"
            }
            count={totalEntries}
            view={view}
            onViewChange={setView}
          >
            <Pagination
              pageNumber={pageNumber}
              pageCount={pageCount}
              onPrevPage={goPrev}
              onNextPage={goNext}
              label="Top pagination"
            />
          </FeedSectionHeader>

          <EntryCollection entries={entries} view={view} />

          <Pagination
            pageNumber={pageNumber}
            pageCount={pageCount}
            onPrevPage={goPrev}
            onNextPage={goNext}
          />
        </>
      )}
    </div>
  );
  // #endregion Render
};
// #endregion
