/**
 * src/components/EntryFeedRow.tsx
 *
 * One entry in the feed's "List" layout: the cover and anime title lead
 * (the feed mixes shows), then author, type, status and rating, then a
 * one-line excerpt. Time sits top right. The votes sit under it from `sm`
 * up; on phones they drop to their own line under the text, so the title
 * keeps the row's width. The cover is a poster on phones and a 16:9 still
 * above.
 */
import { Link } from "react-router";
import { formatRelativeTime } from "../utils/formatRelativeTime";
import {
  getEntryAnimeTitle,
  getEntryAuthorLabel,
  getEntryCoverUrl,
} from "../utils/entryDisplay";
import { useAuth } from "../hooks/useAuth";
import { EntryAuthorAvatar } from "./EntryAuthorAvatar";
import { EntryMetaBadges, EntryVotes } from "./EntryRowParts";
import type { Entry, PublicEntry } from "../types/database.types";

interface EntryFeedRowProps {
  entry: Entry | PublicEntry;
}

export const EntryFeedRow = ({ entry }: EntryFeedRowProps) => {
  const { user } = useAuth();
  const coverUrl = getEntryCoverUrl(entry);

  return (
    <div className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-md border border-neutral-800 bg-neutral-950 py-2 pr-4 pl-2 transition-colors hover:border-rose-400/40">
      <Link
        to={`/entry/${entry.id}`}
        className="col-start-1 row-start-1 flex min-w-0 items-center gap-3.5 sm:row-span-2"
      >
        <div className="flex aspect-2/3 w-13 shrink-0 items-center justify-center overflow-hidden rounded bg-neutral-900 text-[10px] text-neutral-600 sm:aspect-video sm:w-24">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            "No Image"
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm font-semibold text-white transition-colors group-hover:text-rose-300">
            {getEntryAnimeTitle(entry)}
          </span>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <EntryAuthorAvatar entry={entry} size="xs" />
            <span className="truncate text-xs font-semibold text-neutral-300">
              {getEntryAuthorLabel(entry, user?.id)}
            </span>
            <EntryMetaBadges entry={entry} />
          </div>

          {entry.content && (
            <p className="truncate text-xs text-neutral-400">{entry.content}</p>
          )}
        </div>
      </Link>

      <time className="col-start-2 row-start-1 self-start justify-self-end pt-0.5 text-xs text-neutral-500">
        {formatRelativeTime(entry.created_at)}
      </time>

      {/* Indented past the poster on phones, so it lines up with the text */}
      <div className="col-span-2 row-start-2 pl-16.5 sm:col-span-1 sm:col-start-2 sm:self-end sm:justify-self-end sm:pb-0.5 sm:pl-0">
        <EntryVotes entry={entry} />
      </div>
    </div>
  );
};
