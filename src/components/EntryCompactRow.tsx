/**
 * src/components/EntryCompactRow.tsx
 *
 * Slim single-line entry row for the season/series detail pages' "Recent
 * entries" list — the compact counterpart to FeaturedEntry's spotlight
 * treatment there. Every row is about the same show, so it leaves the title
 * out; the feed's List layout, which mixes shows, uses EntryFeedRow.
 */
import { Link } from "react-router";
import { formatRelativeTime } from "../utils/formatRelativeTime";
import { getEntryAuthorLabel } from "../utils/entryDisplay";
import { useAuth } from "../hooks/useAuth";
import { EntryAuthorAvatar } from "./EntryAuthorAvatar";
import { EntryMetaBadges, EntryVotes } from "./EntryRowParts";
import type { Entry, PublicEntry } from "../types/database.types";

interface EntryCompactRowProps {
  entry: Entry | PublicEntry;
}

export const EntryCompactRow = ({ entry }: EntryCompactRowProps) => {
  const { user } = useAuth();

  return (
    <div className="group flex items-center gap-3 rounded-md border border-neutral-800 bg-neutral-950 px-3 py-2.5 transition-colors hover:border-rose-400/40">
      <Link
        to={`/entry/${entry.id}`}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <EntryAuthorAvatar entry={entry} size="sm" />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-xs font-semibold text-neutral-200">
              {getEntryAuthorLabel(entry, user?.id)}
            </span>
            <EntryMetaBadges entry={entry} />
            <time className="ml-auto shrink-0 text-xs text-neutral-500">
              {formatRelativeTime(entry.created_at)}
            </time>
          </div>

          {entry.content && (
            <p className="mt-0.5 truncate text-xs text-neutral-400">
              {entry.content}
            </p>
          )}
        </div>
      </Link>

      <EntryVotes entry={entry} />
    </div>
  );
};
