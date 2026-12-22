/**
 * src/pages/UserProfilePage.tsx
 *
 * Page to view a user's profile, list, and stats — the anime list on the
 * anime site, the manga list on the manga site (both come from the same
 * fetch; `listEntriesForMedia` splits them).
 *
 * By default the anime list is series-level: one card per franchise, or per
 * standalone show. The Series / Seasons / All toggle (`?view=`) re-derives
 * it per season or both (see `cardsForView`). It is fetched once and then
 * viewed, searched, sorted, filtered and paginated in memory, so none of
 * those interactions costs a request. Manga is flat, so its list has no
 * view toggle.
 *
 * Lists are friends-only: RLS on user_anime_entries/user_franchise_entries
 * returns nothing for a stranger's profile, so the friendship check here is
 * purely so the page can say "private" rather than misreport an empty list
 * as "no anime in list yet".
 */
import { useMemo } from "react";
import { useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { useUrlPage } from "../hooks/useUrlPage";
import { useUrlParam } from "../hooks/useUrlParam";
import { useUrlSearchQuery } from "../hooks/useUrlSearchQuery";
import { getProfileByUsername } from "../services/supabase/profiles";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import { fetchFranchises } from "../services/supabase/franchises";
import {
  getFriends,
  getFriendshipStatus,
} from "../services/supabase/friendships";
import { ProfileHeader } from "../components/ProfileHeader";
import { AnimeListStats } from "../components/AnimeListStats";
import { ListToolbar } from "../components/ListToolbar";
import { ListViewToggle } from "../components/ListViewToggle";
import { ProfileListItem } from "../components/ProfileListItem";
import { Skeleton } from "../components/ui/Skeleton";
import { Pagination } from "../components/ui/Pagination";
import {
  buildProfileListCards,
  cardMatchesSearch,
  cardsForView,
  franchiseKeysNeedingMembers,
  listEntriesForMedia,
} from "../utils/listEntries";
import {
  DEFAULT_LIST_VIEW,
  isListView,
  listViewNoun,
} from "../constants/listView";
import type { ListView } from "../constants/listView";
import {
  DEFAULT_SORT_KEY,
  isSortKey,
  sortProfileCards,
} from "../constants/listSort";
import type { SortKey } from "../constants/listSort";
import { isAnimeListFilter } from "../constants/animeStatus";
import type { AnimeListFilter } from "../constants/animeStatus";

const ITEMS_PER_PAGE = 12;

// View state (filter/search/sort/page) lives in the URL so Back-navigating
// from a season/series detail page restores the exact list the user left —
// same pattern as SettingsPage's `?tab=`. A fresh nav Link to the bare
// `/profile/:username` (no query string) still resets to defaults, which is
// the desired split between "came back" and "started over".

// #region Component Logic

export const UserProfilePage = () => {
  const { username } = useParams<{ username: string }>();
  const { user, initializing } = useAuth();
  const { mode } = useMediaMode();
  const copy = MEDIA_COPY[mode];
  const [activeFilter, setActiveFilter] = useUrlParam<AnimeListFilter>(
    "filter",
    "all",
    isAnimeListFilter
  );
  const [urlView, handleViewChange] = useUrlParam<ListView>(
    "view",
    DEFAULT_LIST_VIEW,
    isListView
  );
  // Manga has no series level, so there is nothing to toggle between: every
  // card is a title ("all" is the view whose noun says so).
  const hasViewLevels = mode === "anime";
  const view: ListView = hasViewLevels ? urlView : "all";
  const [sortKey, handleSortChange] = useUrlParam<SortKey>(
    "sort",
    DEFAULT_SORT_KEY,
    isSortKey
  );

  const {
    query,
    setQuery,
    settledQuery: effectiveQuery,
  } = useUrlSearchQuery(200, true);

  const {
    data: profile,
    isLoading: profileLoading,
    error: profileError,
  } = useQuery({
    queryKey: ["profile", username],
    queryFn: () => getProfileByUsername(username!),
    enabled: !!username,
  });
  const isOwnProfile = user?.id === profile?.id;

  const { data: friendshipStatus, isLoading: friendshipLoading } = useQuery({
    queryKey: ["friendshipStatus", user?.id, profile?.id],
    queryFn: () => getFriendshipStatus(profile!.id),
    enabled: !!user && !!profile?.id && !isOwnProfile,
  });

  // Whether this list is ours to see at all. Mirrors the RLS predicate on
  // user_anime_entries; the server is what actually enforces it — this only
  // decides which message to show, so it doesn't gate the queries below
  // (that would serialize them behind friendshipStatus for no real benefit).
  const canViewList = isOwnProfile || !!friendshipStatus?.isFriend;
  // Until auth and the friendship check settle, canViewList is false for a
  // list we may well be allowed to see. Treat that as loading rather than
  // flashing "private" (or popping the toggle in a beat after the heading).
  const accessPending = initializing || (!isOwnProfile && friendshipLoading);

  const {
    data: allListEntries,
    isLoading: listLoading,
    error: listError,
  } = useQuery({
    queryKey: userListQueryKey(profile?.id),
    queryFn: () => fetchUserListEntries(profile!.id),
    enabled: !!profile?.id,
  });
  // One fetch holds both sites' entries; everything below sees this site's.
  const listEntries = useMemo(
    () => allListEntries && listEntriesForMedia(allListEntries, mode),
    [allListEntries, mode]
  );

  // Series tracked with none of their seasons in the list carry no metadata of
  // their own. The franchises view derives title/art/year span in SQL, so this
  // is one small row per series rather than every member anime.
  const orphanFranchiseKeys = useMemo(
    () => franchiseKeysNeedingMembers(listEntries ?? []),
    [listEntries]
  );

  const { data: orphanFranchises } = useQuery({
    queryKey: ["franchises", orphanFranchiseKeys],
    queryFn: () => fetchFranchises(orphanFranchiseKeys),
    enabled: orphanFranchiseKeys.length > 0,
    // Public metadata that only changes on import; without this, every
    // switch back from the manga site (where there are no keys) refetches.
    staleTime: 5 * 60 * 1000,
  });

  const seriesCards = useMemo(
    () => buildProfileListCards(listEntries ?? [], orphanFranchises ?? []),
    [listEntries, orphanFranchises]
  );

  // The cards at the selected level. Everything below — stats, filter,
  // search, sort, pagination — runs over these, so the tiles always count
  // what the grid shows.
  const viewCards = useMemo(
    () => cardsForView(seriesCards, view),
    [seriesCards, view]
  );
  const countNoun = listViewNoun(view, viewCards.length);

  const stats = useMemo(() => {
    const ratings = viewCards
      .map((card) => card.rating)
      .filter((rating): rating is number => rating != null);
    return {
      total: viewCards.length,
      watching: viewCards.filter((c) => c.status === "watching").length,
      completed: viewCards.filter((c) => c.status === "completed").length,
      dropped: viewCards.filter((c) => c.status === "dropped").length,
      notStarted: viewCards.filter((c) => c.status === "not_started").length,
      avgRating:
        ratings.length > 0
          ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)
          : "N/A",
    };
  }, [viewCards]);

  // The settled query, trimmed: what the list is filtered by, and what the
  // empty state quotes back.
  const searchTerm = effectiveQuery.trim();

  // Filter, then search, then sort — all in memory over the single fetch.
  const visibleCards = useMemo(() => {
    const search = searchTerm.toLowerCase();
    const matched = viewCards.filter(
      (card) =>
        (activeFilter === "all" || card.status === activeFilter) &&
        cardMatchesSearch(card, search)
    );
    return sortProfileCards(matched, sortKey);
  }, [viewCards, activeFilter, searchTerm, sortKey]);

  const {
    pageNumber,
    pageCount,
    pageItems: paginatedCards,
    goPrev,
    goNext,
  } = useUrlPage(
    visibleCards,
    ITEMS_PER_PAGE,
    // Not complete until the orphan-series cards are in too: rewriting the
    // URL against the shorter list would wipe a valid `?page=` from a Back
    // nav. The season cards still render meanwhile.
    !!listEntries &&
      (orphanFranchiseKeys.length === 0 || orphanFranchises !== undefined)
  );

  const { data: friends } = useQuery({
    queryKey: ["friends", profile?.id],
    queryFn: () => getFriends(profile!.id),
    enabled: !!user && !!profile?.id,
  });

  const handleFilterChange = (filter: AnimeListFilter) => {
    setActiveFilter(filter);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePrevPage = () => {
    goPrev();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNextPage = () => {
    goNext();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Copy for an empty page of results. A view with no cards at all can only
  // be Seasons — the toggle is hidden while the list itself is empty — and
  // means everything is tracked at the series level.
  // Quotes the settled query — the one the list was actually filtered by —
  // not the search box, which runs ahead of it while typing.
  const emptyState = searchTerm
    ? {
        title: `No ${listViewNoun(view, 0)} match "${searchTerm}"`,
        hint: "Try a different title, or clear your search to see the whole list.",
      }
    : viewCards.length === 0
      ? {
          title: "No individual seasons in this list yet",
          hint: "Everything here is tracked as a whole series. Switch to Series to see it.",
        }
      : {
          title: "Nothing in this filter yet",
          hint: "Pick another status above to see the rest of the list.",
        };

  // #endregion Component Logic

  // #region Render

  if (profileLoading) {
    return <ProfilePageSkeleton />;
  }

  if (profileError || !profile) {
    return <div className="text-zinc-400">User not found</div>;
  }

  return (
    <div className="flex flex-col gap-6">
      <ProfileHeader
        profile={profile}
        friendCount={friends?.length ?? 0}
        isOwnProfile={isOwnProfile}
        canAddFriend={!!user}
        canViewFriends={!initializing && !!user}
      />

      {/* Stats Cards (count the selected view's cards) */}
      {canViewList && listEntries && (
        <AnimeListStats
          stats={stats}
          activeFilter={activeFilter}
          onFilterChange={handleFilterChange}
          media={mode}
        />
      )}

      {/* Anime List */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-600 uppercase">
              {copy.listEyebrow}
            </p>
            <h2 className="mt-1 text-2xl font-semibold text-rose-400">
              {copy.listTitle}
            </h2>
          </div>

          {/* Shown while access or the list is still loading, so it appears
              with the heading rather than a beat later; hidden for a private,
              failed or genuinely empty list. */}
          {hasViewLevels &&
            (accessPending ||
              (canViewList && (listLoading || seriesCards.length > 0))) && (
              <ListViewToggle view={view} onChange={handleViewChange} />
            )}
        </div>

        {accessPending ? (
          <ListGridSkeleton />
        ) : !canViewList ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-800 bg-[#0c0c0f] px-4 py-12 text-center">
            <p className="text-lg text-zinc-400">This list is private</p>
            <p className="max-w-md text-sm text-zinc-500">
              {user
                ? `Add ${profile.username} as a friend to see what they're ${copy.doing}.`
                : `Sign in and add ${profile.username} as a friend to see what they're ${copy.doing}.`}
            </p>
          </div>
        ) : listLoading ? (
          <ListGridSkeleton />
        ) : listError ? (
          <div className="text-zinc-400">
            Couldn't load this list. Refresh the page to try again.
          </div>
        ) : seriesCards.length === 0 ? (
          <div className="text-zinc-400">No {copy.noun} in list yet</div>
        ) : (
          <>
            <ListToolbar
              query={query}
              onQueryChange={setQuery}
              sortKey={sortKey}
              onSortChange={handleSortChange}
              resultCount={visibleCards.length}
              totalCount={viewCards.length}
              countNoun={countNoun}
              pageNumber={pageNumber}
              pageCount={pageCount}
              onPrevPage={handlePrevPage}
              onNextPage={handleNextPage}
            />

            {paginatedCards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 px-6 py-16 text-center">
                <SearchX aria-hidden className="size-7 text-zinc-700" />
                <p className="mt-4 text-sm font-medium text-zinc-300">
                  {emptyState.title}
                </p>
                <p className="mt-1 text-sm text-zinc-600">{emptyState.hint}</p>
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="mt-4 inline-flex h-8 cursor-pointer items-center rounded-md border border-zinc-800 bg-neutral-950/60 px-3 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              // No AnimatePresence/layout here. `mode="popLayout"` gives
              // exiting cards `position: absolute`, and since this grid is not
              // a positioned ancestor they resolved against the page and flew
              // over the header — with no `exit` variant to fade them, they
              // just sat there. Filtering and paging drop a dozen cards at
              // once, so that happened a dozen times over.
              //
              // Cards are keyed by groupKey, so a re-sort *moves* the nodes
              // that stay on the page rather than remounting them: they don't
              // re-fade, only cards genuinely entering the page do.
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {paginatedCards.map((card) => (
                  <ProfileListItem
                    key={card.groupKey}
                    card={card}
                    isOwnProfile={isOwnProfile}
                  />
                ))}
              </div>
            )}

            <Pagination
              pageNumber={pageNumber}
              pageCount={pageCount}
              onPrevPage={handlePrevPage}
              onNextPage={handleNextPage}
              className="pt-2"
            />
          </>
        )}
      </section>
    </div>
  );
};

// #endregion Render

// Just the toolbar+grid portion, shaped to match ListToolbar + the card grid
// below it — used once listEntries starts loading (profile/header/stats
// have already rendered by then).
function ListGridSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-11 w-full rounded-lg" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="aspect-[3/4] w-full" />
        ))}
      </div>
    </div>
  );
}

// Full-page shape (header + stats + toolbar + grid), for the initial
// profile fetch — matches ProfileHeader/AnimeListStats' real proportions so
// there's no dramatic collapse-then-expand once the real profile loads.
function ProfilePageSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-28 w-full rounded-xl sm:h-32" />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-[70px] w-full rounded-lg" />
        ))}
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <ListGridSkeleton />
      </div>
    </div>
  );
}
