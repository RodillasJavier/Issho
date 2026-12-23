/**
 * src/components/SearchSuggestions.tsx
 *
 * The body of the navbar search: the desktop dropdown and the mobile search
 * sheet render this same panel, so the two can't drift. It's presentational
 * over `useSearchSuggestions` — the owner holds the query, the highlighted
 * row and what opening a row does, because the input's ↑/↓/↵ handling needs
 * them too.
 *
 * Rows are `role="option"` inside a `role="listbox"` driven by the input's
 * `aria-activedescendant`, so focus never leaves the box while arrowing.
 */
import { useState, type MouseEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRightIcon, ClockIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { addAniListAnimeToList } from "../api/watchlist";
import { listInvalidationKeys } from "../services/supabase/userLists";
import { animeCatalogQueryKey } from "../services/supabase/anime";
import { STATUS_BADGE_STYLES, statusLabel } from "../constants/animeStatus";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { Skeleton } from "./ui/Skeleton";
import { cn, focusRing, radius } from "../styles/tokens";
import {
  splitMatch,
  suggestionDomId,
  type BuzzSuggestion,
  type LocalSuggestion,
  type RemoteSuggestion,
  type SearchSuggestion,
} from "../utils/searchSuggestions";
import type { SearchSuggestionsModel } from "../hooks/useSearchSuggestions";
import type { AnimeStatus } from "../types/database.types";

// #region Types
export type SearchPanelVariant = "dropdown" | "sheet";

interface SearchSuggestionsProps {
  model: SearchSuggestionsModel;
  query: string;
  variant: SearchPanelVariant;
  listboxId: string;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  onOpen: (suggestion: SearchSuggestion) => void;
  onPickRecent: (term: string) => void;
  /** The suggestion currently being imported from AniList, if any. */
  openingId: string | null;
  openError: string | null;
}
// #endregion Types

export const SearchSuggestions = ({
  model,
  query,
  variant,
  listboxId,
  activeIndex,
  onActiveIndexChange,
  onOpen,
  onPickRecent,
  openingId,
  openError,
}: SearchSuggestionsProps) => {
  const { search, options } = model;
  const activeId = options[activeIndex]?.id ?? null;
  // An added title leaves the AniList section for "In Issho" (it's imported
  // now), taking its Add button with it — so the confirmation lives here.
  const [added, setAdded] = useState<{ title: string; query: string } | null>(
    null
  );
  const addedTitle = added?.query === query ? added.title : null;

  const rowProps = (suggestion: SearchSuggestion) => ({
    id: suggestionDomId(listboxId, suggestion),
    active: suggestion.id === activeId,
    onHover: () => onActiveIndexChange(options.indexOf(suggestion)),
    onOpen: () => onOpen(suggestion),
    href: suggestion.kind === "remote" ? undefined : suggestion.href,
    variant,
  });

  // Only option rows (in labelled groups) go inside `role="listbox"`; the
  // chips, recents, notes and links around them stay outside it, where
  // assistive tech treats them as the ordinary links and text they are.
  return (
    <div className="flex flex-col">
      {openError && (
        <p role="alert" className="px-5 pt-4 text-sm text-danger">
          {openError}
        </p>
      )}
      <p
        role="status"
        className={addedTitle ? "px-5 pt-4 text-sm text-green-300" : "sr-only"}
      >
        {addedTitle && `Added “${addedTitle}” to your list.`}
      </p>

      {search.isSearching ? (
        <ResultsState
          model={model}
          query={query}
          variant={variant}
          listboxId={listboxId}
          rowProps={rowProps}
          openingId={openingId}
          onAdded={(title) => setAdded({ title, query })}
        />
      ) : (
        <EmptyQueryState
          model={model}
          variant={variant}
          listboxId={listboxId}
          rowProps={rowProps}
          onPickRecent={onPickRecent}
        />
      )}

      {variant === "dropdown" && (
        <div
          aria-hidden
          className="flex gap-4 border-t border-line-subtle bg-surface-sunken px-5 py-2.5 text-xs text-content-muted"
        >
          <span>
            <Kbd>↑↓</Kbd> move
          </span>
          <span>
            <Kbd>↵</Kbd> open
          </span>
          <span>
            <Kbd>esc</Kbd> close
          </span>
        </div>
      )}
    </div>
  );
};

// #region States
type RowPropsFor = (suggestion: SearchSuggestion) => RowCommonProps;

const EmptyQueryState = ({
  model,
  variant,
  listboxId,
  rowProps,
  onPickRecent,
}: {
  model: SearchSuggestionsModel;
  variant: SearchPanelVariant;
  listboxId: string;
  rowProps: RowPropsFor;
  onPickRecent: (term: string) => void;
}) => {
  const { browseGenres, recent, buzz, search } = model;
  const { noun } = MEDIA_COPY[useMediaMode().mode];

  return (
    <>
      <div className="px-4 pt-4 pb-2">
        <SectionLabel className="mb-2.5">
          {variant === "dropdown" ? "Browse · ↵ on an empty search" : "Browse"}
        </SectionLabel>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/search"
            className={cn(
              chipClassName,
              "border-accent-line/45 bg-accent/8 font-semibold text-accent-text-hover hover:border-accent-line"
            )}
          >
            All {noun}
            <ArrowRightIcon aria-hidden className="size-3.5" />
          </Link>
          {search.isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className={cn("h-8 w-20", radius.pill)} />
              ))
            : browseGenres.map((genre) => (
                <Link
                  key={genre}
                  to={`/search?${new URLSearchParams({ genre }).toString()}`}
                  className={cn(chipClassName, chipRestingClassName)}
                >
                  {genre}
                </Link>
              ))}
        </div>

        {recent.length > 0 && (
          <>
            <SectionLabel className="mt-5 mb-2.5">Recent</SectionLabel>
            <div className="flex flex-wrap gap-2">
              {recent.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => onPickRecent(term)}
                  className={cn(chipClassName, chipRestingClassName)}
                >
                  <ClockIcon aria-hidden className="size-3.5" />
                  {term}
                </button>
              ))}
            </div>
          </>
        )}

        {buzz.length > 0 && (
          <SectionLabel id={`${listboxId}-buzz`} className="mt-5 mb-1.5">
            Buzzing in your circle
          </SectionLabel>
        )}
      </div>

      {/* Always rendered: it's what the box's aria-controls points at. */}
      <div
        id={listboxId}
        role="listbox"
        aria-labelledby={buzz.length > 0 ? `${listboxId}-buzz` : undefined}
        aria-label={buzz.length > 0 ? undefined : "Search suggestions"}
        className={buzz.length > 0 ? "px-2 pb-2" : undefined}
      >
        {buzz.map((suggestion) => (
          <SuggestionRow key={suggestion.id} {...rowProps(suggestion)}>
            <RowContent suggestion={suggestion} query="" />
          </SuggestionRow>
        ))}
      </div>
    </>
  );
};

const ResultsState = ({
  model,
  query,
  variant,
  listboxId,
  rowProps,
  openingId,
  onAdded,
}: {
  model: SearchSuggestionsModel;
  query: string;
  variant: SearchPanelVariant;
  listboxId: string;
  rowProps: RowPropsFor;
  openingId: string | null;
  onAdded: (title: string) => void;
}) => {
  const { search, local, remote, seeAll } = model;
  const { searchesRemote, trimmedQuery: trimmed } = search;

  if (search.isLoading) {
    return (
      <div className="px-2 pt-2 pb-2">
        <SectionHeader label="In Issho" />
        <SkeletonRows count={3} variant={variant} />
        <div
          id={listboxId}
          role="listbox"
          aria-label="Search suggestions"
          aria-busy="true"
        />
      </div>
    );
  }

  const nothingFound =
    local.length === 0 &&
    remote.length === 0 &&
    !search.remotePending &&
    !search.rateLimited &&
    !search.remoteFailed;

  // What the AniList half has to say when it has no rows to show. Shown in
  // place of the rows, and announced from outside the listbox.
  const aniListMessage = search.rateLimited
    ? "AniList is catching its breath. More results in a few seconds, or press ↵ for the full search page."
    : search.remoteFailed
      ? "AniList isn't responding right now. Issho's own results are above."
      : null;

  return (
    <div className="px-2 pb-2">
      {nothingFound && (
        <div role="status" className="px-6 pt-7 pb-6 text-center">
          <p className="text-base font-semibold text-content">
            Nothing called “{trimmed}”
          </p>
          <p className="mt-1.5 text-sm text-content-muted">
            {search.showSignInHint
              ? "Not in Issho yet. Sign in to search AniList's full catalog too."
              : searchesRemote
                ? "Not in Issho, and AniList came back empty too. Check the spelling, or try the Japanese title."
                : "Not in Issho. Check the spelling, or try the Japanese title."}
          </p>
          {search.showSignInHint && <SignInLink className="mt-3" />}
        </div>
      )}

      <div id={listboxId} role="listbox" aria-label="Search suggestions">
        {!nothingFound && local.length > 0 && (
          <div role="group" aria-label="In Issho">
            <SectionHeader
              label="In Issho"
              note={
                search.localResults.length > local.length
                  ? `${search.localResults.length} matches`
                  : undefined
              }
            />
            {local.map((suggestion) => (
              <SuggestionRow key={suggestion.id} {...rowProps(suggestion)}>
                <RowContent suggestion={suggestion} query={query} />
              </SuggestionRow>
            ))}
          </div>
        )}

        {!nothingFound && searchesRemote && (
          <div role="group" aria-label="From AniList">
            <SectionHeader
              label="From AniList"
              note={search.remotePending ? "searching…" : undefined}
            />
            {aniListMessage ? (
              <AniListNote>{aniListMessage}</AniListNote>
            ) : remote.length > 0 ? (
              remote.map((suggestion) => (
                <RemoteRow
                  key={suggestion.id}
                  suggestion={suggestion}
                  query={query}
                  opening={openingId === suggestion.id}
                  onAdded={onAdded}
                  {...rowProps(suggestion)}
                />
              ))
            ) : search.remotePending ? (
              <SkeletonRows count={2} variant={variant} />
            ) : (
              <p aria-hidden className="px-3 py-2 text-sm text-content-subtle">
                Nothing new on AniList.
              </p>
            )}
          </div>
        )}

        {seeAll && variant === "dropdown" && (
          <SuggestionRow
            {...rowProps(seeAll)}
            className="mt-1.5 justify-between border-t border-line-subtle px-3 py-3 font-semibold text-accent-line"
          >
            <span className="truncate">See all results for “{trimmed}”</span>
            <ArrowRightIcon aria-hidden className="size-4 shrink-0" />
          </SuggestionRow>
        )}
      </div>

      {/* The AniList note above is visual only (no text inside a listbox);
          this is the same message for screen readers. */}
      <p role="status" className="sr-only">
        {!nothingFound && searchesRemote && aniListMessage}
      </p>

      {!nothingFound && search.showSignInHint && (
        <div className="flex items-center justify-between gap-3 px-3 pt-3 pb-1 text-sm text-content-muted">
          <span>More on AniList's full catalog.</span>
          <SignInLink />
        </div>
      )}
    </div>
  );
};
// #endregion States

// #region Rows
interface RowCommonProps {
  id: string;
  active: boolean;
  onHover: () => void;
  onOpen: () => void;
  /** Rows with a page are real links (so open-in-new-tab works). */
  href?: string;
  variant: SearchPanelVariant;
}

/** Plain clicks open through `onOpen` (which also records the search);
 * modified clicks fall through to the link so open-in-new-tab still works. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

const SuggestionRow = ({
  id,
  active,
  onHover,
  onOpen,
  variant,
  href,
  className,
  children,
}: RowCommonProps & {
  className?: string;
  children: ReactNode;
}) => {
  const rowClassName = cn(
    "flex w-full cursor-pointer items-center gap-3 rounded-xl text-left transition-colors",
    variant === "sheet" ? "px-3 py-2.5" : "px-2.5 py-2",
    active ? "bg-white/5" : "hover:bg-white/3",
    className
  );

  if (href) {
    return (
      <Link
        id={id}
        to={href}
        role="option"
        aria-selected={active}
        tabIndex={-1}
        onMouseMove={active ? undefined : onHover}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onOpen();
        }}
        className={rowClassName}
      >
        {children}
      </Link>
    );
  }

  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      onMouseMove={active ? undefined : onHover}
      onClick={onOpen}
      className={rowClassName}
    >
      {children}
    </div>
  );
};

const RowContent = ({
  suggestion,
  query,
  trailing,
}: {
  suggestion: LocalSuggestion | BuzzSuggestion | RemoteSuggestion;
  query: string;
  trailing?: ReactNode;
}) => {
  const { before, hit, after } = splitMatch(suggestion.title, query);
  const status = suggestion.kind === "remote" ? null : suggestion.status;

  return (
    <>
      <Cover url={suggestion.coverUrl} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold text-content">
          {before}
          {hit && <span className="text-accent-line">{hit}</span>}
          {after}
        </span>
        <span
          className={cn(
            "truncate text-xs",
            suggestion.kind === "buzz" ? "text-zinc-300" : "text-content-muted"
          )}
        >
          {suggestion.meta}
        </span>
      </span>
      {status && <StatusBadge status={status} />}
      {trailing}
    </>
  );
};

/** An AniList row: opening it imports the title, and Add puts it straight on
 * the viewer's list (as "To Watch") without leaving the search. */
const RemoteRow = ({
  suggestion,
  query,
  opening,
  onAdded,
  ...row
}: RowCommonProps & {
  suggestion: RemoteSuggestion;
  query: string;
  opening: boolean;
  /** Called once it's on the list; the row itself is about to go (the title
   * moves to "In Issho"), so the panel shows the confirmation. */
  onAdded: (title: string) => void;
}) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const add = useMutation({
    mutationFn: () =>
      addAniListAnimeToList(suggestion.media.id, user!.id, "not_started"),
    onSuccess: () => {
      onAdded(suggestion.title);
      for (const key of [...listInvalidationKeys(user?.id), ["entries"]]) {
        queryClient.invalidateQueries({ queryKey: key });
      }
      queryClient.invalidateQueries({
        queryKey: animeCatalogQueryKey,
        exact: true,
      });
    },
  });

  return (
    // The Add button sits beside the option rather than inside it: an
    // interactive control nested in role="option" is unreachable to
    // assistive tech.
    <div role="presentation" className="relative">
      <SuggestionRow
        {...row}
        className={row.variant === "sheet" ? "pr-16" : "pr-24"}
      >
        <RowContent
          suggestion={suggestion}
          query={query}
          trailing={
            opening && (
              <Loader2Icon
                aria-label="Opening"
                className="size-4 shrink-0 animate-spin text-content-muted"
              />
            )
          }
        />
      </SuggestionRow>
      <button
        type="button"
        disabled={!user || add.isPending}
        onClick={() => add.mutate()}
        aria-label={`Add ${suggestion.title} to your list`}
        className={cn(
          "absolute top-1/2 right-2.5 flex -translate-y-1/2 cursor-pointer items-center justify-center gap-1 border font-medium transition-colors disabled:cursor-default",
          radius.pill,
          focusRing,
          row.variant === "sheet" ? "size-11" : "h-8.5 px-3 text-xs",
          "border-line-strong bg-zinc-900 text-content hover:border-zinc-500"
        )}
      >
        {add.isPending ? (
          <Loader2Icon aria-hidden className="size-3.5 animate-spin" />
        ) : (
          <PlusIcon aria-hidden className="size-3.5" />
        )}
        {row.variant === "dropdown" && (add.isError ? "Retry" : "Add")}
      </button>
    </div>
  );
};
// #endregion Rows

// #region Bits
const chipClassName = cn(
  "flex h-8 cursor-pointer items-center gap-1.5 border px-3 text-sm transition-colors",
  radius.pill,
  focusRing
);
const chipRestingClassName =
  "border-line bg-field font-medium text-zinc-300 hover:border-line-strong hover:text-content";

const SectionLabel = ({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) => (
  <p
    id={id}
    className={cn(
      "px-1 font-mono text-xs tracking-widest text-content-muted uppercase",
      className
    )}
  >
    {children}
  </p>
);

/** Visual only: each section's role="group" carries the label for AT. */
const SectionHeader = ({ label, note }: { label: string; note?: string }) => (
  <div
    aria-hidden
    className="flex items-baseline justify-between px-3 pt-3.5 pb-1.5 font-mono text-xs text-content-muted"
  >
    <span className="tracking-widest uppercase">{label}</span>
    {note && <span>{note}</span>}
  </div>
);

const Cover = ({ url }: { url: string | null }) =>
  url ? (
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      className="h-14 w-10 shrink-0 rounded-md bg-line object-cover"
    />
  ) : (
    <span aria-hidden className="h-14 w-10 shrink-0 rounded-md bg-line" />
  );

const StatusBadge = ({ status }: { status: AnimeStatus }) => {
  const { mode } = useMediaMode();
  return (
    <span
      className={cn(
        "shrink-0 border px-2.5 py-1 text-xs font-medium",
        radius.pill,
        STATUS_BADGE_STYLES[status].className
      )}
    >
      {statusLabel(status, mode)}
    </span>
  );
};

/** Visual only (it sits inside the listbox); ResultsState announces the same
 * message from a status region outside it. */
const AniListNote = ({ children }: { children: ReactNode }) => (
  <div
    aria-hidden
    className="mx-1 mt-1 flex gap-2.5 rounded-xl border border-warning/25 bg-warning/6 px-3.5 py-3"
  >
    <ClockIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
    <p className="text-sm leading-snug text-yellow-200">{children}</p>
  </div>
);

const SkeletonRows = ({
  count,
  variant,
}: {
  count: number;
  variant: SearchPanelVariant;
}) => (
  <div aria-hidden>
    {Array.from({ length: count }).map((_, index) => (
      <div
        key={index}
        className={cn(
          "flex items-center gap-3",
          variant === "sheet" ? "px-3 py-2.5" : "px-2.5 py-2"
        )}
      >
        <Skeleton className="h-14 w-10 shrink-0" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
    ))}
  </div>
);

const SignInLink = ({ className }: { className?: string }) => (
  <Link
    to="/signin"
    className={cn(
      "inline-flex shrink-0 border border-line-strong px-3 py-1.5 text-xs font-medium text-content transition-colors hover:border-zinc-500",
      radius.pill,
      focusRing,
      className
    )}
  >
    Sign in
  </Link>
);

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="font-mono text-xs font-medium text-zinc-300">{children}</kbd>
);
// #endregion Bits
