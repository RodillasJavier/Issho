/**
 * src/components/SearchCatalog.tsx
 *
 * The /search page body (formerly /anime). With nothing typed it browses
 * local franchises (grouped, paginated, genre-filtered). With a query it
 * shows every match: instant in-memory hits merged with debounced AniList
 * results, narrowable by scope (All / In Issho / On my list / From AniList).
 * Adding any of them to your list imports it behind the scenes, so there's
 * no separate "add to database" step.
 *
 * The query is typed into the navbar's search box (or, on phones, this
 * page's own box) and lives in the URL with everything else — `?q=`,
 * `?genre=`, `?scope=`, `?page=` — so Back from a title restores exactly the
 * list the viewer left (#51).
 */
import { useDeferredValue, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { CalendarDays, Filter } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY, plural } from "../constants/mediaCopy";
import { hasAiringCalendar } from "../constants/mediaMode";
import { FranchiseCard } from "./FranchiseCard";
import { SearchResultCard } from "./SearchResultCard";
import { SearchPill } from "./SearchPill";
import { BackButton } from "./BackButton";
import { Skeleton } from "./ui/Skeleton";
import { Pagination } from "./ui/Pagination";
import { Banner } from "./ui/Banner";
import { EmptyState } from "./ui/EmptyState";
import { TabList } from "./TabList";
import {
  hasGenre,
  localResultsInGenre,
  remoteResultsInGenre,
} from "../utils/searchGenre";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useUrlPage } from "../hooks/useUrlPage";
import { useUrlParam } from "../hooks/useUrlParam";
import { useSearchPageBox } from "../hooks/useSearchPageBox";
import { useListStatusLookup } from "../hooks/useListStatusLookup";
import {
  MIN_REMOTE_QUERY_LENGTH,
  REMOTE_DEBOUNCE_MS,
  useAnimeSearch,
} from "../hooks/useAnimeSearch";
import { isOneOf } from "../utils/enumGuard";
import { SEARCH_PAGE_INPUT_ID } from "../constants/search";
import { cn, control, radius, text } from "../styles/tokens";

// #region Types
import type { Anime } from "../types/database.types";
import type { AniListMedia } from "../services/anilistApi";
import type { FranchiseGroup } from "../utils/franchise";

const ITEMS_PER_PAGE = 20;
const ALL_GENRES = "All";
const REMOTE_SKELETON_CARDS = 4;

const SCOPES = ["all", "issho", "list", "anilist"] as const;
type Scope = (typeof SCOPES)[number];
const SCOPE_LABELS: Record<Scope, string> = {
  all: "All",
  issho: "In Issho",
  list: "On my list",
  anilist: "From AniList",
};

// A search result is either a series-level card, a local season card, or an
// AniList-only (not-yet-imported) card.
type SearchItem =
  | { kind: "series"; key: string; group: FranchiseGroup; onList: boolean }
  | { kind: "season"; key: string; localAnime: Anime; onList: boolean }
  | { kind: "remote"; key: string; media: AniListMedia };

const gridClassName =
  "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4";
// #endregion Types

// #region Component Logic
export const SearchCatalog = () => {
  const { user, initializing } = useAuth();
  const { mode } = useMediaMode();
  const copy = MEDIA_COPY[mode];
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  // The box writing `?q=` lives elsewhere (navbar, or the phone box below);
  // this side only reads it, debouncing the AniList half.
  const settledQuery = useDebouncedValue(urlQuery, REMOTE_DEBOUNCE_MS);
  // The grid can hold a hundred cards; re-rendering it is low priority next
  // to keeping the box responsive, so React may skip intermediate keystrokes.
  const deferredQuery = useDeferredValue(urlQuery);

  const search = useAnimeSearch({ query: deferredQuery, settledQuery });
  const { statusOfAnime, statusOfGroup } = useListStatusLookup();
  const { isSearching, trimmedQuery } = search;

  const genreFilters = useMemo(
    () => [
      ALL_GENRES,
      ...[...search.genres].sort((a, b) => a.localeCompare(b)),
    ],
    [search.genres]
  );

  // A `?genre=` that no longer matches any anime (a stale link) falls back
  // to All rather than rendering an empty, unescapable filter.
  const [activeGenre, setActiveGenre] = useUrlParam(
    "genre",
    ALL_GENRES,
    isOneOf(genreFilters)
  );
  const [rawScope, setScope] = useUrlParam("scope", "all", isOneOf(SCOPES));

  // Scopes only mean something to a signed-in viewer: signed out there's no
  // list and no AniList half. Until the session lookup settles, hold the
  // tabs' place and the URL's scope rather than painting the signed-out page
  // for someone who's signed in.
  const scopesPending = isSearching && initializing;
  const showScopes = isSearching && !initializing && !!user;
  const scope: Scope = showScopes || scopesPending ? rawScope : "all";
  // The list and AniList scopes have nothing to show until the session is
  // known (both are signed-in only): hold the results as loading rather
  // than flash "nothing matches".
  const resultsPending =
    search.isLoading || (scopesPending && rawScope !== "all");

  // Browse state (empty query): local anime grouped into franchises.
  // `undefined` while loading or searching (search mode has no pages), so
  // useUrlPage keeps the browse `?page=` intact for when the box is cleared.
  const franchiseGroups = useMemo(() => {
    if (isSearching || !search.catalog) return undefined;
    if (activeGenre === ALL_GENRES) return search.allGroups;
    // Whole groups, as in search: regrouping only the matching members would
    // name and picture a series by whichever of its seasons has the genre.
    return search.allGroups.filter((group) =>
      group.members.some((anime) => hasGenre(anime, activeGenre))
    );
  }, [search.catalog, search.allGroups, activeGenre, isSearching]);

  // Search state: series-first local cards (each series followed by its
  // matching seasons), then AniList additions — both narrowed to the genre.
  const { localItems, remoteItems, localCount } = useMemo(() => {
    const anyGenre = activeGenre === ALL_GENRES;
    const localResults = anyGenre
      ? search.localResults
      : localResultsInGenre(search.localResults, activeGenre);
    const local: SearchItem[] = localResults.flatMap(({ group, matched }) => {
      const seasons = (group.members.length > 1 ? matched : group.members).map(
        (anime): SearchItem => ({
          kind: "season",
          key: `l-${anime.id}`,
          localAnime: anime,
          onList: statusOfAnime(anime.id) != null,
        })
      );
      return group.members.length > 1
        ? [
            {
              kind: "series",
              key: `s-${group.groupKey}`,
              group,
              onList: statusOfGroup(group) != null,
            } satisfies SearchItem,
            ...seasons,
          ]
        : seasons;
    });
    const remote: SearchItem[] = (
      anyGenre
        ? search.remoteResults
        : remoteResultsInGenre(search.remoteResults, activeGenre)
    ).map((media) => ({ kind: "remote", key: `a-${media.id}`, media }));
    return {
      localItems: local,
      remoteItems: remote,
      localCount: localResults.length,
    };
  }, [
    search.localResults,
    search.remoteResults,
    activeGenre,
    statusOfAnime,
    statusOfGroup,
  ]);

  const scoped: Record<Scope, SearchItem[]> = {
    all: [...localItems, ...remoteItems],
    issho: localItems,
    list: localItems.filter((item) => item.kind !== "remote" && item.onList),
    anilist: remoteItems,
  };
  const results = scoped[scope];

  // AniList cards still coming: hold their place with skeletons.
  const remoteLoading =
    search.remotePending && (scope === "all" || scope === "anilist");

  const totalFranchises = franchiseGroups?.length ?? 0;
  const {
    pageNumber,
    pageCount,
    pageItems: paginatedGroups,
    goPrev,
    goNext,
  } = useUrlPage(franchiseGroups, ITEMS_PER_PAGE);

  const title = isSearching
    ? `Results for “${trimmedQuery}”`
    : activeGenre !== ALL_GENRES
      ? `${activeGenre} ${copy.noun}`
      : `Browse ${copy.noun}`;
  // #endregion Component Logic

  // #region Render
  if (search.error) {
    console.error(search.error);
    return (
      <div className="mt-8 text-zinc-400">
        Error loading {copy.noun}: {search.error.message}
      </div>
    );
  }

  return (
    <div className="w-full">
      <PhoneSearchBar />

      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className={text.eyebrow}>
            {isSearching ? "Search" : `${capitalize(copy.noun)} discovery`}
          </p>
          <h1 className={cn(text.pageTitle, "mt-3 break-words")}>{title}</h1>
          {isSearching ? (
            <ResultCounts
              loading={resultsPending}
              localCount={localCount}
              remoteCount={search.searchesRemote ? remoteItems.length : null}
              remotePending={search.remotePending}
            />
          ) : (
            <p className={text.pageSubtitle}>{copy.browseSubtitle}</p>
          )}
        </div>
        {!isSearching && hasAiringCalendar(mode) && (
          <Link
            to="/calendar"
            className={cn(
              control.base,
              control.size.md,
              control.variant.secondary
            )}
          >
            <CalendarDays aria-hidden className="size-4" />
            Airing calendar
          </Link>
        )}
      </section>

      {/* Filters */}
      <section
        aria-label="Filters"
        className="mt-6 flex flex-col gap-3 border-t border-zinc-800 py-4"
      >
        {scopesPending && (
          <div className="flex gap-2 overflow-hidden">
            {SCOPES.map((value) => (
              <Skeleton key={value} className="h-9 w-24 shrink-0" />
            ))}
          </div>
        )}
        {showScopes && (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <TabList
              value={scope}
              onChange={setScope}
              ariaLabel="Result scope"
              options={SCOPES.map((value) => ({
                value,
                label:
                  `${SCOPE_LABELS[value]} ${search.isLoading ? "" : scoped[value].length}`.trim(),
              }))}
            />
          </div>
        )}

        {search.isLoading ? (
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-7 w-16 shrink-0" />
            ))}
          </div>
        ) : (
          genreFilters.length > 1 && (
            // One scrolling row on phones, wrapping from sm up.
            <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <Filter aria-hidden className="size-4 shrink-0 text-zinc-600" />
              {genreFilters.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setActiveGenre(genre)}
                  aria-pressed={activeGenre === genre}
                  className={`shrink-0 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none ${
                    activeGenre === genre
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          )
        )}
      </section>

      {/* Results */}
      <section
        id="search-results"
        aria-labelledby="library-heading"
        aria-busy={resultsPending || remoteLoading}
        className="mt-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-y-2">
          <h2
            id="library-heading"
            className="text-sm font-semibold tracking-[0.14em] text-zinc-300 uppercase"
          >
            {isSearching ? SCOPE_LABELS[scope] : "Explore titles"}
          </h2>
          <div className="flex items-center gap-3">
            {resultsPending ? (
              <Skeleton className="h-4 w-20" />
            ) : (
              <p className="font-mono text-xs text-zinc-600">
                {isSearching
                  ? `${results.length} ${results.length === 1 ? "result" : "results"}`
                  : plural(totalFranchises, copy.browseUnit, copy.browseUnits)}
              </p>
            )}
            {!isSearching && !search.isLoading && (
              <Pagination
                pageNumber={pageNumber}
                pageCount={pageCount}
                onPrevPage={goPrev}
                onNextPage={goNext}
                label="Top pagination"
              />
            )}
          </div>
        </div>

        {resultsPending ? (
          <SkeletonGrid count={8} />
        ) : isSearching ? (
          <SearchResultsGrid
            results={results}
            loading={remoteLoading}
            query={trimmedQuery}
            scope={scope}
            rateLimited={search.rateLimited}
            remoteFailed={search.remoteFailed}
            showSignInHint={search.showSignInHint}
            noun={copy.noun}
          />
        ) : paginatedGroups.length > 0 ? (
          <>
            <div className={gridClassName}>
              {paginatedGroups.map((group) => (
                <FranchiseCard key={group.groupKey} group={group} />
              ))}
            </div>

            <Pagination
              pageNumber={pageNumber}
              pageCount={pageCount}
              onPrevPage={goPrev}
              onNextPage={goNext}
              className="mt-8"
            />
          </>
        ) : (
          <EmptyState
            title={`No ${copy.noun} in the database yet`}
            hint="Search for a title to add the first one."
          />
        )}
      </section>
    </div>
  );
  // #endregion Render
};

const capitalize = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1);

// #region Subcomponents
/** Phones have no navbar box, so the page carries its own (bound to the same
 * `?q=`), with a back arrow beside it. */
const PhoneSearchBar = () => {
  const { query, setQuery, handleKeyDown } = useSearchPageBox();

  return (
    <div className="mb-6 flex items-center gap-2 md:hidden">
      <BackButton
        href="/"
        hideLabel
        className={cn(
          "flex size-11 shrink-0 cursor-pointer items-center justify-center text-zinc-300 transition-colors hover:text-zinc-50",
          radius.pill
        )}
        iconClassName="size-5"
      />
      <SearchPill
        tone="sheet"
        className="min-w-0 flex-1"
        inputId={SEARCH_PAGE_INPUT_ID}
        value={query}
        onValueChange={setQuery}
        onKeyDown={handleKeyDown}
        loading={false}
        inputProps={{ "aria-controls": "search-results" }}
      />
    </div>
  );
};

const ResultCounts = ({
  loading,
  localCount,
  remoteCount,
  remotePending,
}: {
  loading: boolean;
  localCount: number;
  /** `null` when AniList isn't searched (signed out). */
  remoteCount: number | null;
  remotePending: boolean;
}) => {
  if (loading) {
    return <Skeleton className="mt-3 h-4 w-48" />;
  }
  return (
    <p className={text.pageSubtitle}>
      {localCount} in Issho
      {remoteCount !== null &&
        (remotePending
          ? " · searching AniList…"
          : ` · ${remoteCount} more from AniList`)}
    </p>
  );
};

const SearchResultsGrid = ({
  results,
  loading,
  query,
  scope,
  rateLimited,
  remoteFailed,
  showSignInHint,
  noun,
}: {
  /** "anime" or "manga", for the sign-in hint. */
  noun: string;
  results: SearchItem[];
  loading: boolean;
  query: string;
  scope: Scope;
  rateLimited: boolean;
  remoteFailed: boolean;
  showSignInHint: boolean;
}) => {
  const aniListMessage =
    scope === "issho" || scope === "list"
      ? null
      : rateLimited
        ? "AniList is catching its breath — more results in a few seconds. Issho's own results are below."
        : remoteFailed
          ? "AniList isn't responding right now, so only titles already in Issho are shown."
          : null;
  const aniListNote = aniListMessage && (
    <Banner tone="warning" className="mb-4" message={aniListMessage} />
  );

  if (results.length === 0 && !loading) {
    return (
      <>
        {aniListNote}
        <EmptyState
          title={
            scope === "list"
              ? `Nothing on your list matches “${query}”`
              : `Nothing called “${query}”`
          }
          hint={
            showSignInHint
              ? "Sign in to search AniList's full catalog for more titles."
              : query.length < MIN_REMOTE_QUERY_LENGTH
                ? "Keep typing to search AniList too."
                : "Try a different title, character, or alternate spelling."
          }
        >
          {showSignInHint && <SignInHintLink noun={noun} />}
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {aniListNote}
      <div className={gridClassName}>
        {results.map((item) =>
          item.kind === "series" ? (
            <FranchiseCard key={item.key} group={item.group} />
          ) : item.kind === "season" ? (
            <SearchResultCard
              key={item.key}
              localAnime={item.localAnime}
              anilistMedia={null}
            />
          ) : (
            <SearchResultCard
              key={item.key}
              localAnime={null}
              anilistMedia={item.media}
            />
          )
        )}
        {loading &&
          Array.from({ length: REMOTE_SKELETON_CARDS }).map((_, index) => (
            <Skeleton key={index} className="aspect-2/3 w-full rounded-xl" />
          ))}
      </div>

      {showSignInHint && (
        <div className="mt-6 rounded-xl border border-dashed border-zinc-800 bg-zinc-950 px-5 py-6 text-center">
          <p className="text-sm text-zinc-400">
            Can't find what you're looking for?
          </p>
          <SignInHintLink noun={noun} />
        </div>
      )}
    </>
  );
};

const SignInHintLink = ({ noun }: { noun: string }) => (
  <Link
    to="/signin"
    className="mt-2 inline-flex text-sm font-medium text-rose-400 transition-colors hover:text-rose-300"
  >
    Sign in to search + browse more {noun}
  </Link>
);

const SkeletonGrid = ({ count }: { count: number }) => (
  <div className={gridClassName}>
    {Array.from({ length: count }).map((_, index) => (
      <Skeleton key={index} className="aspect-2/3 w-full rounded-xl" />
    ))}
  </div>
);
// #endregion Subcomponents
