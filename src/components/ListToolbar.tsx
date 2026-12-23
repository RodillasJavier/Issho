/**
 * src/components/ListToolbar.tsx
 *
 * Search box and sort dropdown above a profile's list, plus a live result
 * count and (optionally) the top pagination control, inline to the right of
 * sort. Search/sort narrow an already-fetched list in memory — nothing here
 * triggers a refetch; pagination state is still owned by the caller, this
 * just gives it a place to render.
 */
import { ArrowUpDown, Search, X } from "lucide-react";
import { SORT_OPTIONS } from "../constants/listSort";
import type { SortKey } from "../constants/listSort";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { Pagination } from "./ui/Pagination";
import { SelectMenu } from "./ui/SelectMenu";

// #region Types
interface ListToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  resultCount: number;
  totalCount: number;
  /** What to call the cards in the unfiltered count ("57 series") */
  countNoun: string;
  pageNumber: number;
  pageCount: number;
  onPrevPage: () => void;
  onNextPage: () => void;
}
// #endregion Types

// #region Component Logic
export const ListToolbar = ({
  query,
  onQueryChange,
  sortKey,
  onSortChange,
  resultCount,
  totalCount,
  countNoun,
  pageNumber,
  pageCount,
  onPrevPage,
  onNextPage,
}: ListToolbarProps) => {
  const { noun } = MEDIA_COPY[useMediaMode().mode];
  // #endregion Component Logic

  // #region Render
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Search */}
      <div className="relative h-9 w-full sm:max-w-sm">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search this list by title..."
          aria-label={`Search ${noun} in this list`}
          className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 pr-9 pl-9 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-600 hover:border-zinc-700 focus:border-rose-400/60 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-1 text-zinc-500 transition-colors hover:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-y-2 gap-x-3 sm:justify-end">
        <span
          aria-live="polite"
          className="font-mono text-xs leading-none tracking-[0.18em] whitespace-nowrap text-zinc-500 uppercase translate-y-px"
        >
          {/* Narrows for a status filter as well as a search — otherwise it
              reads "57 series" while nine are on screen. The `!query` keeps a
              search that happens to match everything from reading identically
              to no search at all, which would leave this live region silent. */}
          {resultCount === totalCount && !query
            ? `${totalCount} ${countNoun}`
            : `${resultCount} of ${totalCount}`}
        </span>

        <SelectMenu
          label="Sort"
          icon={ArrowUpDown}
          menuLabel="Sort order"
          options={SORT_OPTIONS}
          value={sortKey}
          onChange={onSortChange}
        />

        <Pagination
          pageNumber={pageNumber}
          pageCount={pageCount}
          onPrevPage={onPrevPage}
          onNextPage={onNextPage}
          label="Top pagination"
        />
      </div>
    </div>
  );
  // #endregion Render
};
