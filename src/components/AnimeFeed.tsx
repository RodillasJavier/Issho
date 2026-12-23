/**
 * src/components/AnimeFeed.tsx
 *
 * One title's detail view (routes /anime/:id and /manga/:id): a full-bleed
 * hero, a sticky sidebar with list tracking, and the title's own community
 * entries. An anime season also links up to its series and lists its sibling
 * "Seasons & films" (current season highlighted); a manga is flat, so it has
 * neither, and shows chapters and volumes where an anime shows episodes.
 *
 * The page pulls the site along with it (useSyncMediaMode), so a shared
 * manga link opens the manga site, and a URL with the other medium's prefix
 * redirects to the canonical one.
 */
import { useEffect, useMemo } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ArrowRight, Plus } from "lucide-react";
import type { Anime } from "../types/database.types";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../hooks/useAuth";
import { ListStatusButton } from "./ListStatusButton";
import { DetailHero } from "./DetailHero";
import { DetailPageSkeleton } from "./DetailPageSkeleton";
import { DetailSidebar } from "./DetailSidebar";
import { SeasonsList } from "./SeasonsList";
import { ShareButton } from "./ShareButton";
import { WatchStatusBadge } from "./WatchStatusBadge";
import { CommunityEntriesSection } from "./CommunityEntriesSection";
import { fetchAnime } from "../services/supabase/anime";
import {
  entriesQueryKey,
  fetchEntriesWithCounts,
} from "../services/supabase/entries";
import { fetchUserAnimeStatuses } from "../services/supabase/userAnimeList";
import { listTargetQueryOptions } from "../services/supabase/userLists";
import {
  ANIME_METADATA_STALE_TIME,
  useFranchiseMembers,
} from "../hooks/useFranchiseMembers";
import { franchiseDisplayTitle } from "../utils/franchise";
import { animeDetailPath, splitGenres } from "../utils/anime";
import { useSyncMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY, detailStats } from "../constants/mediaCopy";

// #region Types
interface AnimeFeedProps {
  animeId: string;
}
// #endregion

// #region Component Logic
export const AnimeFeed = ({ animeId }: AnimeFeedProps) => {
  const { user } = useAuth();
  const location = useLocation();

  // Shares the feed cache with the homepage feed/Friends page/Series page
  // (per CLAUDE.md), so this never triggers its own fetch once that's warm,
  // and gets the same accurate like/dislike/comment counts they do. Being
  // the same RLS-scoped fetch, the community posts below are the viewer's
  // friends' posts, not everyone's.
  const { data: allEntries } = useQuery({
    queryKey: entriesQueryKey(user?.id),
    queryFn: fetchEntriesWithCounts,
    enabled: !!user,
  });
  const entries = useMemo(
    () =>
      allEntries?.filter(
        (entry) => entry.anime_id === animeId && entry.franchise_key == null
      ),
    [allEntries, animeId]
  );

  const { data: listEntry } = useQuery(
    listTargetQueryOptions({ kind: "anime", anime_id: animeId }, user?.id)
  );

  const {
    data: anime,
    isLoading,
    error,
  } = useQuery<Anime, Error>({
    queryKey: ["anime", animeId],
    queryFn: () => fetchAnime(animeId),
    // Lets a sibling season's cache seeding (useFranchiseMembers) actually
    // skip the redundant fetch on click-through, not just hide it visually —
    // staleTime is observer-level, so it has to be set here too.
    staleTime: ANIME_METADATA_STALE_TIME,
  });

  useSyncMediaMode(anime?.media_type);

  const franchiseKey = anime?.franchise_key ?? null;
  const { franchiseMembers, isMultiEntryFranchise } =
    useFranchiseMembers(franchiseKey);
  const franchiseTitle =
    franchiseDisplayTitle(franchiseMembers ?? []) ??
    anime?.franchise_title ??
    "this series";

  const memberIds = useMemo(
    () => (franchiseMembers ?? []).map((member) => member.id),
    [franchiseMembers]
  );
  const { data: statusByAnimeId, error: statusError } = useQuery({
    // memberIds is included so a franchise gaining/losing members mid-session
    // (e.g. a new season gets imported while this page is open) invalidates
    // the cached result instead of silently serving stale statuses under an
    // unchanged key.
    queryKey: ["userAnimeStatuses", franchiseKey, user?.id, memberIds],
    queryFn: () => fetchUserAnimeStatuses(user!.id, memberIds),
    enabled: !!user && isMultiEntryFranchise && memberIds.length > 0,
  });
  // fetchUserAnimeStatuses throws on failure per this codebase's service
  // convention; without this, a failed fetch would leave statusByAnimeId
  // undefined forever with zero indication anything went wrong (the seasons
  // list's badges/progress bar would just silently never appear).
  useEffect(() => {
    if (statusError) console.error(statusError);
  }, [statusError]);
  // #endregion

  // #region Render
  if (error) {
    console.error(error);
    return <div>Error loading title: {error.message}</div>;
  }

  if (isLoading || !anime) {
    return <DetailPageSkeleton />;
  }

  // /anime/:id for a manga (or the reverse) still finds the row, since both
  // live in one table; send it to the prefix that matches.
  const canonicalPath = animeDetailPath(anime);
  if (location.pathname !== canonicalPath) {
    return <Navigate to={{ ...location, pathname: canonicalPath }} replace />;
  }

  const media = anime.media_type;
  const copy = MEDIA_COPY[media];
  const stats = detailStats(anime);

  const bannerUrl = anime.banner_image_url ?? anime.cover_image_url ?? null;
  const subtitle = [anime.name_japanese, anime.year?.toString()]
    .filter(Boolean)
    .join(" · ");
  const genres = splitGenres(anime.genres);

  return (
    <div className="flex flex-col gap-10">
      <DetailHero
        bannerUrl={bannerUrl}
        eyebrow={copy.detailEyebrow}
        title={anime.name}
        subtitle={subtitle || undefined}
        aboveActions={
          isMultiEntryFranchise && franchiseKey != null ? (
            <Link
              to={`/series/${franchiseKey}`}
              className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-rose-300 transition-colors hover:text-rose-200"
            >
              <span className="break-words">Part of {franchiseTitle}</span>
              <ArrowRight aria-hidden className="size-4 shrink-0" />
            </Link>
          ) : undefined
        }
        statusBadge={
          listEntry ? (
            <WatchStatusBadge status={listEntry.status} media={media} />
          ) : undefined
        }
        genres={genres}
        description={anime.description}
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <DetailSidebar
          rating={listEntry?.rating ?? null}
          stats={stats}
          actions={
            <>
              <Link
                to={`/entry/create?animeId=${animeId}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-700 bg-zinc-950/45 px-3 py-2 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:bg-zinc-800"
              >
                <Plus aria-hidden className="size-4 text-rose-300" />
                Create an entry
              </Link>
              {user && (
                <ListStatusButton
                  target={{ kind: "anime", anime_id: animeId }}
                  media={media}
                />
              )}
              <ShareButton />
            </>
          }
          seasonsSection={
            isMultiEntryFranchise && franchiseMembers ? (
              <SeasonsList
                members={franchiseMembers}
                currentId={animeId}
                statusByAnimeId={statusByAnimeId}
                currentSeasonHref={
                  franchiseKey != null ? `/series/${franchiseKey}` : undefined
                }
              />
            ) : undefined
          }
        />

        <section className="min-w-0 flex-1">
          <CommunityEntriesSection
            entries={entries}
            emptyMessage={
              user
                ? `No activity for ${copy.thisTitle} from you or your friends yet. Be the first to post!`
                : `Sign in to see activity for ${copy.thisTitle} from your friends.`
            }
          />
        </section>
      </div>
    </div>
  );
  // #endregion Render
};
