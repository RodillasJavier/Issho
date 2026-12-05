/**
 * src/components/CommunityEntriesSection.tsx
 *
 * "From your circle" entries section shared by the season (AnimeFeed) and
 * series (FranchisePage) detail views — identical chrome, only the empty
 * state copy differs per caller. The most recent entry (or few, rotating)
 * gets FeaturedEntry's spotlight treatment, same as the homepage feed. Below
 * it, ALL entries (including the ones already spotlighted above — this is
 * deliberate, not deduped) render as a paginated list of slim EntryCompactRow
 * items, following the same fetch-once-then-slice pattern EntryList uses for
 * the homepage feed: everything here is a client-side slice of the array the
 * caller already fetched, no extra network requests.
 *
 * "Community" here means the viewer's friends, not every user: the callers
 * pass in the same RLS-scoped feed fetch the homepage uses, filtered by
 * anime/franchise.
 *
 * The page lives in the URL (`useUrlPage`), so Back from an entry restores
 * it, and hopping to another season/series resets it on its own — those are
 * plain links that carry no `?page=`.
 */
import { FeaturedEntry } from "./FeaturedEntry";
import { EntryCompactRow } from "./EntryCompactRow";
import { Pagination } from "./ui/Pagination";
import { useUrlPage } from "../hooks/useUrlPage";
import type { Entry } from "../types/database.types";

const ENTRIES_PER_PAGE = 10;

interface CommunityEntriesSectionProps {
  // `undefined` while the feed is still loading — distinct from `[]`, so a
  // `?page=` from the URL isn't clamped away before the entries arrive.
  entries: Entry[] | undefined;
  emptyMessage: string;
}

export const CommunityEntriesSection = ({
  entries,
  emptyMessage,
}: CommunityEntriesSectionProps) => {
  const { pageNumber, pageCount, pageItems, goPrev, goNext } = useUrlPage(
    entries,
    ENTRIES_PER_PAGE
  );

  const featuredEntries = (entries ?? []).slice(0, 5);
  // Keying on the actual entry ids (rather than array identity, which
  // changes on every render) lets the carousel remount and reset its
  // rotation only when the underlying entries truly change.
  const featuredKey = featuredEntries.map((entry) => entry.id).join(",");

  return (
    <section
      aria-labelledby="activity-heading"
      className="border-t border-zinc-800 pt-8"
    >
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-400">
            From your circle
          </p>

          <h2
            id="activity-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100"
          >
            Recent entries
          </h2>
        </div>
      </div>

      {featuredEntries.length > 0 ? (
        <div className="flex flex-col gap-4">
          <FeaturedEntry key={featuredKey} entries={featuredEntries} />

          <Pagination
            pageNumber={pageNumber}
            pageCount={pageCount}
            onPrevPage={goPrev}
            onNextPage={goNext}
            label="Top pagination"
          />

          <div className="flex flex-col gap-2">
            {pageItems.map((entry) => (
              <EntryCompactRow key={entry.id} entry={entry} />
            ))}
          </div>

          <Pagination
            pageNumber={pageNumber}
            pageCount={pageCount}
            onPrevPage={goPrev}
            onNextPage={goNext}
          />
        </div>
      ) : (
        <p className="py-8 text-center text-gray-400">{emptyMessage}</p>
      )}
    </section>
  );
};
