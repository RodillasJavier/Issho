/**
 * src/components/EntryDetail.tsx
 *
 * Single-post page, laid out around the post: banner, type eyebrow, title and
 * byline, then the review, then comments. A sticky left rail (stacked inline
 * between the review and the comments below `lg`) holds Back, the author's
 * take — their LIVE status/rating for the season from user_anime_entries (or
 * the series from user_franchise_entries), series progress, and the reactions
 * — and a show card with the viewer's own list button. Frozen post values
 * only appear as a labelled fallback when the author no longer tracks it.
 *
 * Two fetch paths. Signed in, it reads `entries` directly and RLS decides:
 * you get the row only if you wrote it or you're friends with whoever did,
 * so a link to a stranger's entry resolves to the not-visible state below.
 * Signed out, it goes through get_public_entry, which returns no author at
 * all — so the rail has no identity to show and falls back to the frozen
 * post values.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ArrowUpRight, EyeOff } from "lucide-react";
import supabase from "../supabase-client";
import { useAuth } from "../hooks/useAuth";
import { fetchPublicEntry } from "../services/supabase/entries";
import { BackButton } from "./BackButton";
import { LikeButton } from "./LikeButton";
import { CommentSection } from "./CommentSection";
import { ListStatusButton } from "./ListStatusButton";
import { EntryAuthorTake, type SeriesProgress } from "./EntryAuthorTake";
import { EntryShowCard } from "./EntryShowCard";
import { Skeleton } from "./ui/Skeleton";
import { getEntryTypeLabel } from "../constants/entryTypes";
import { listEntryCopy } from "../constants/listEntry";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { useSyncMediaMode } from "../hooks/useMediaMode";
import { animeDetailPath, titleMeta } from "../utils/anime";
import {
  getEntryAnimeTitle,
  getEntryCoverUrl,
  getEntryMediaType,
} from "../utils/entryDisplay";
import { WatchStatusBadge } from "./WatchStatusBadge";
import { UserInfo } from "./UserInfo";
import { EntryTypeIcon } from "./EntryTypeIcon";
import { fetchFranchisesByKey } from "../services/supabase/franchises";
import { countCompletedAnimeEntries } from "../services/supabase/userAnimeList";
import { listTargetQueryOptions } from "../services/supabase/userLists";
import { useFranchiseMembers } from "../hooks/useFranchiseMembers";
import {
  franchiseDisplayTitle,
  franchiseHero,
  yearRangeLabel,
} from "../utils/franchise";
import { formatRelativeTime } from "../utils/formatRelativeTime";
import { cn, control, surface, text } from "../styles/tokens";

// #region Types
import {
  hasAuthor,
  type Entry,
  type PublicEntry,
} from "../types/database.types";
import type { ListTarget } from "../types/listEntry";
import { ScoreText } from "./ScoreText";

interface EntryDetailProps {
  entryId: string;
}
// #endregion Types

// #region Component Logic
// Returns null rather than throwing when RLS hides the row, so the caller can
// tell "not visible to you" apart from a genuine fetch failure.
const fetchEntryById = async (id: string): Promise<Entry | null> => {
  const { data, error } = await supabase
    .from("entries")
    .select(
      `
      *,
      anime(*),
      profile:profiles!user_id(id, username, avatar_url)
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);

  const entry = data as Entry | null;
  if (entry?.franchise_key == null) return entry;

  const franchises = await fetchFranchisesByKey([entry]);
  return { ...entry, franchise: franchises.get(entry.franchise_key) };
};

const fullDateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
  timeStyle: "short",
});

export const EntryDetail = ({ entryId }: EntryDetailProps) => {
  const { user, initializing } = useAuth();

  const {
    data,
    error,
    isLoading: entryLoading,
  } = useQuery<Entry | PublicEntry | null, Error>({
    queryKey: ["entry", entryId, user?.id],
    queryFn: () => (user ? fetchEntryById(entryId) : fetchPublicEntry(entryId)),
    // Which RPC to call is an auth decision, so it has to wait for auth. Firing
    // early doesn't just waste a request: `user` is null until the session
    // resolves, so a signed-in visitor would fetch the *anonymous* entry — the
    // de-identified shape with no author and no comments — and could paint it
    // before the real one replaces it.
    enabled: !initializing,
  });

  // A disabled query reports isLoading, but so does one that hasn't been
  // allowed to start; both mean "not ready", which is what the render wants.
  const isLoading = initializing || entryLoading;

  const authorId = data && hasAuthor(data) ? data.user_id : undefined;
  const animeId = data?.anime_id;
  // A post belongs to its title's site, so a shared link opens the right one.
  useSyncMediaMode(data?.anime?.media_type);

  const animeFranchiseKey = data?.anime?.franchise_key ?? null;
  const isOwnEntry = !!user && authorId === user.id;
  // Series-level entries lead with the author's franchise tracking; per-season
  // entries lead with the season.
  const isSeriesEntry = !!data?.franchise_key;

  const seasonTarget: ListTarget | null = animeId
    ? { kind: "anime", anime_id: animeId }
    : null;

  // The author's current entries, through the same slot key the list button
  // uses — on your own entry the two share one cache entry, so changing your
  // status from the rail updates the take beside it. A series entry never
  // reads the season slot.
  const {
    data: authorSeasonEntry,
    isFetched: seasonEntryFetched,
    isError: seasonEntryError,
  } = useQuery(
    listTargetQueryOptions(isSeriesEntry ? null : seasonTarget, authorId)
  );

  // A series entry is about the franchise it was posted to; a season entry
  // follows its anime. If a series entry's franchise has since been emptied
  // (its anime re-keyed into another chain), fall back to the anime's current
  // franchise rather than rendering an empty series.
  const postedMembers = useFranchiseMembers(
    data?.franchise_key ?? animeFranchiseKey
  );
  const franchiseRekeyed =
    isSeriesEntry &&
    animeFranchiseKey != null &&
    animeFranchiseKey !== data?.franchise_key &&
    postedMembers.franchiseMembers?.length === 0;
  const currentMembers = useFranchiseMembers(
    franchiseRekeyed ? animeFranchiseKey : null
  );
  const franchiseKey = franchiseRekeyed
    ? animeFranchiseKey
    : (data?.franchise_key ?? animeFranchiseKey);
  const { franchiseMembers, isMultiEntryFranchise } = franchiseRekeyed
    ? currentMembers
    : postedMembers;

  const franchiseTarget: ListTarget | null =
    franchiseKey != null
      ? { kind: "franchise", franchise_key: franchiseKey }
      : null;

  // A series entry already proves the franchise is real, so it needn't wait
  // on the members fetch; a season entry only wants the series row when the
  // franchise has more than one member.
  const franchiseQuery = listTargetQueryOptions(franchiseTarget, authorId);
  const {
    data: authorFranchiseEntry,
    isFetched: franchiseEntryFetched,
    isError: franchiseEntryError,
  } = useQuery({
    ...franchiseQuery,
    enabled: franchiseQuery.enabled && (isSeriesEntry || isMultiEntryFranchise),
  });

  const members = franchiseMembers ?? [];
  const memberIds = members.map((member) => member.id);

  const { data: completedSeasons = 0 } = useQuery({
    queryKey: ["userAnimeList", authorId, "completedCount", memberIds],
    queryFn: () => countCompletedAnimeEntries(authorId!, memberIds),
    enabled: !!authorId && isMultiEntryFranchise && memberIds.length > 0,
  });

  // Fall back to the frozen post values when the author no longer tracks it.
  const authorLiveEntry = isSeriesEntry
    ? authorFranchiseEntry
    : authorSeasonEntry;
  const authorEntryFetched = isSeriesEntry
    ? franchiseEntryFetched
    : seasonEntryFetched;
  // A failed read says nothing about whether the author still tracks it.
  const authorEntryError = isSeriesEntry
    ? franchiseEntryError
    : seasonEntryError;
  const isLive = !!authorLiveEntry;
  // Until the author's list answers, neither the live nor the frozen values
  // are known to be the right ones.
  const awaitingLive = !!authorId && !authorEntryFetched;
  const displayStatus = authorLiveEntry
    ? authorLiveEntry.status
    : (data?.status_value ?? null);
  const displayScore = authorLiveEntry
    ? authorLiveEntry.score
    : (data?.score_value ?? null);

  const seriesTitle = franchiseDisplayTitle(members);
  // #endregion Component Logic

  // #region Render
  if (isLoading) {
    return <EntryDetailSkeleton />;
  }

  if (error) {
    console.error(error);
    return <div>Error loading entry: {error.message}</div>;
  }

  // RLS returns no row for an entry belonging to someone you aren't friends
  // with — indistinguishable from a deleted entry, and deliberately so.
  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <BackButton href="/" />
        <section
          className={cn(
            surface.card,
            "mx-auto w-full max-w-md px-8 py-10 text-center"
          )}
        >
          <div className="mx-auto grid size-12 place-items-center rounded-full border border-line bg-surface-sunken text-content-muted">
            <EyeOff className="size-5" aria-hidden="true" />
          </div>
          <p className={cn(text.eyebrow, "mt-5")}>Entry</p>
          <h1 className="mt-2.5 text-2xl font-semibold text-content">
            This entry isn't visible to you
          </h1>
          <p className="mt-3 text-sm leading-6 text-content-muted">
            {user
              ? "It may have been deleted, or it belongs to someone you're not friends with."
              : "Sign in to see entries from your friends."}
          </p>
          <Link
            to={user ? "/" : "/signin"}
            className={cn(
              control.base,
              control.size.md,
              control.variant.primary,
              "mt-6 px-6"
            )}
          >
            {user ? "Back to feed" : "Sign in"}
          </Link>
        </section>
      </div>
    );
  }

  const anime = data.anime;
  // Wording follows the post's own title, not the site mode: the two only
  // differ for the instant before useSyncMediaMode catches up.
  const media = getEntryMediaType(data);
  const profile = "profile" in data ? data.profile : null;
  const authorName = profile?.username ?? null;
  // A series entry is described by its members, and by what came with the entry
  // itself until (or unless) they load.
  const seriesHero = isSeriesEntry ? franchiseHero(members) : null;
  const bannerUrl =
    seriesHero?.bannerUrl ??
    data.franchise?.banner_image_url ??
    anime?.banner_image_url ??
    anime?.cover_image_url;
  const description = seriesHero?.description ?? anime?.description;
  const subjectTitle = isSeriesEntry
    ? (seriesTitle ?? getEntryAnimeTitle(data))
    : anime?.name;
  const subjectHref = isSeriesEntry
    ? `/series/${franchiseKey}`
    : animeDetailPath({ id: data.anime_id, media_type: media });
  const subjectTarget = isSeriesEntry ? franchiseTarget : seasonTarget;

  // Rail: the author's take. Signed out there is no author, so only the
  // frozen post values remain.
  let takeHeading = "At posting";
  let sourceNote: string | undefined;
  let frozenNote: string | undefined;
  let seriesProgress: SeriesProgress | undefined;
  if (authorId) {
    takeHeading = isOwnEntry ? "Your take" : "Author's take";
    const listOwner = isOwnEntry
      ? "your"
      : authorName
        ? `${authorName}'s`
        : "the author's";
    if (isLive) {
      sourceNote = `Live from ${listOwner} list.`;
    } else if (authorEntryError) {
      sourceNote = `Couldn't load ${listOwner} list — showing the values as posted.`;
    } else if (!awaitingLive && (displayStatus || displayScore)) {
      frozenNote = `As of posting — no longer in ${listOwner} list`;
    }
    if (isMultiEntryFranchise) {
      seriesProgress = {
        // A series entry's own status/rating are already the card's values.
        row: isSeriesEntry
          ? undefined
          : {
              status: authorFranchiseEntry?.status ?? null,
              score: authorFranchiseEntry?.score ?? null,
              pending: !franchiseEntryFetched,
            },
        completed: completedSeasons,
        total: members.length,
      };
    }
  }

  // The viewer's list button: in the take card on your own entry (it *is*
  // your take), in the show card on anyone else's.
  const listButton =
    user && subjectTarget ? (
      <ListStatusButton
        target={subjectTarget}
        media={media}
        franchiseTitle={seriesTitle ?? undefined}
        announce={false}
      />
    ) : undefined;

  // Rail: the show card
  const showMeta = isSeriesEntry
    ? [
        "Series",
        yearRangeLabel(
          members.flatMap((member) => (member.year ? [member.year] : []))
        ),
        members.length > 0 ? `${members.length} seasons` : null,
      ]
    : [anime ? titleMeta(anime) : null];
  const showCover = seriesHero?.coverUrl ?? getEntryCoverUrl(data);

  const createdAt = new Date(data.created_at);

  return (
    <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10">
      {/* Back sits at the top of the rail on lg; above the banner below it. */}
      <div className="mb-4 lg:hidden">
        <BackButton href="/" />
      </div>

      {/* Header */}
      <header className="min-w-0 animate-[entry-fade-in_0.45s_ease-out] lg:col-start-2 lg:row-start-1">
        {bannerUrl && (
          <img
            src={bannerUrl}
            alt=""
            className="h-44 w-full rounded-xl border border-line object-cover sm:h-64 lg:h-72"
          />
        )}

        <p className={cn(text.eyebrow, "mt-6 flex items-center gap-2 sm:mt-8")}>
          <EntryTypeIcon type={data.entry_type} className="size-3.5" />
          {getEntryTypeLabel(data.entry_type)}
          {isSeriesEntry && " · Series"}
        </p>
        <Link
          to={subjectHref}
          className="group mt-3 inline-flex items-start gap-3 text-content transition-colors hover:text-accent-text-hover"
        >
          <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            {subjectTitle}
          </h1>
          <ArrowUpRight
            className="mt-1.5 size-6 shrink-0 text-content-subtle transition-colors group-hover:text-accent-text-hover sm:mt-2 lg:mt-3 lg:size-7"
            aria-hidden="true"
          />
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {profile ? (
            <UserInfo
              username={profile.username}
              avatarUrl={profile.avatar_url}
              size="md"
            />
          ) : (
            <span className="flex items-center gap-2">
              <span
                className="grid size-10 place-items-center rounded-full bg-line text-sm text-content-muted"
                aria-hidden="true"
              >
                ?
              </span>
              <span className="font-semibold text-content-muted">
                Anonymous
              </span>
            </span>
          )}
          {isOwnEntry && (
            <span className="rounded border border-line px-1.5 py-0.5 font-mono text-xs tracking-wider text-content-muted uppercase">
              You
            </span>
          )}
          <span className="text-content-faint" aria-hidden="true">
            ·
          </span>
          <time
            dateTime={data.created_at}
            title={fullDateFormat.format(createdAt)}
            className="text-sm text-content-muted"
          >
            {formatRelativeTime(data.created_at)}
          </time>
        </div>
      </header>

      {/* Body */}
      <div className="mt-7 min-w-0 lg:col-start-2 lg:row-start-2 lg:mt-8">
        {data.content ? (
          <p className="max-w-3xl text-base leading-8 whitespace-pre-line text-zinc-300 sm:text-lg">
            {data.content}
          </p>
        ) : (
          <>
            {data.entry_type === "rating" && data.score_value ? (
              <p className="text-lg text-zinc-300">
                Rated{" "}
                <span className="font-semibold text-accent-line">
                  <ScoreText score={data.score_value} />
                </span>{" "}
                at the time of posting
              </p>
            ) : data.status_value ? (
              <p className="flex flex-wrap items-center gap-3 text-xl text-zinc-300">
                Marked as
                <WatchStatusBadge
                  status={data.status_value}
                  media={media}
                  size="md"
                />
              </p>
            ) : null}

            {/* A post with no text still gets something to read. */}
            {description && (
              <section className="mt-7 max-w-3xl">
                <h2 className={text.label}>{MEDIA_COPY[media].aboutHeading}</h2>
                <p className="mt-2.5 line-clamp-3 text-base leading-7 text-content-muted">
                  {description}
                </p>
                <Link
                  to={subjectHref}
                  className="mt-2 inline-block text-sm font-medium text-accent-line hover:text-accent-text-hover"
                >
                  More
                </Link>
              </section>
            )}
          </>
        )}
      </div>

      {/* Rail */}
      <aside
        aria-label="Entry details"
        className="mt-8 flex flex-col gap-3 lg:sticky lg:top-24 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:gap-4 lg:self-start"
      >
        <div className="hidden lg:block">
          <BackButton
            href="/"
            className="-mt-2.5 -mb-2 inline-flex h-11 cursor-pointer items-center gap-2 pr-2 text-sm font-medium text-content-muted transition-colors hover:text-content"
          />
        </div>

        <EntryAuthorTake
          heading={takeHeading}
          status={displayStatus}
          statusControl={isOwnEntry ? listButton : undefined}
          score={displayScore}
          pending={awaitingLive}
          sourceNote={sourceNote}
          frozenNote={frozenNote}
          series={seriesProgress}
          media={media}
        >
          <LikeButton
            entryId={entryId}
            entryType={data.entry_type}
            likesCount={data.likes_count}
            dislikesCount={data.dislikes_count}
          />
        </EntryAuthorTake>

        <EntryShowCard
          title={subjectTitle ?? "Untitled"}
          coverUrl={showCover}
          meta={showMeta.filter(Boolean).join(" · ") || null}
          href={subjectHref}
          linkLabel={
            listEntryCopy(isSeriesEntry ? "franchise" : "anime", media)
              .viewLabel
          }
          listControl={isOwnEntry ? undefined : listButton}
        />
      </aside>

      {/* Comments */}
      <div className="mt-12 min-w-0 border-t border-line pt-8 lg:col-start-2 lg:row-start-3">
        <CommentSection entryId={entryId} commentCount={data.comment_count} />
      </div>
    </div>
  );
};
// #endregion Render

// Shaped to roughly match the rail + main layout above, so there's no
// dramatic collapse-then-expand once the real entry loads.
function EntryDetailSkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-x-10">
      <div className="hidden flex-col gap-4 lg:flex">
        <Skeleton className="h-6 w-16" />
        <div className={cn(surface.card, "p-5")}>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-5 h-6 w-full" />
          <Skeleton className="mt-4 h-8 w-full" />
          <Skeleton className="mt-6 h-11 w-full" />
        </div>
        <div className={cn(surface.card, "p-5")}>
          <Skeleton className="h-24 w-17" />
          <Skeleton className="mt-4 h-4 w-24" />
        </div>
      </div>

      <div className="min-w-0">
        <Skeleton className="h-44 w-full sm:h-64 lg:h-72" />
        <Skeleton className="mt-8 h-3 w-24" />
        <Skeleton className="mt-4 h-10 w-3/4" />
        <Skeleton className="mt-5 h-10 w-48" />
        <Skeleton className="mt-8 h-24 w-full max-w-3xl" />
      </div>
    </div>
  );
}
