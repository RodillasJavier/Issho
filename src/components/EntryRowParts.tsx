/**
 * src/components/EntryRowParts.tsx
 *
 * The pieces both entry rows share: EntryCompactRow on the season/series
 * pages and EntryFeedRow in the feed's List layout.
 */
import { MessageCircle, Star } from "lucide-react";
import { getEntryTypeLabel } from "../constants/entryTypes";
import { STATUS_COLORS, statusLabel } from "../constants/animeStatus";
import { getEntryMediaType } from "../utils/entryDisplay";
import type { Entry, PublicEntry } from "../types/database.types";
import { EntryTypeIcon } from "./EntryTypeIcon";
import { EntryVoteButtons } from "./EntryVoteButtons";
import { ScoreText } from "./ScoreText";

interface EntryRowPartProps {
  entry: Entry | PublicEntry;
}

/** Entry type, status badge and rating, as inline siblings. */
export const EntryMetaBadges = ({ entry }: EntryRowPartProps) => (
  <>
    <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-rose-400">
      <EntryTypeIcon type={entry.entry_type} className="size-2.5" />
      {getEntryTypeLabel(entry.entry_type)}
    </span>
    {entry.status_value && (
      <span
        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[entry.status_value]}`}
      >
        {statusLabel(entry.status_value, getEntryMediaType(entry))}
      </span>
    )}
    {entry.score_value && (
      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-yellow-500">
        <Star className="size-3 fill-current" />
        <ScoreText score={entry.score_value} />
      </span>
    )}
  </>
);

/** Vote buttons and comment count. Outside the row's link, never inside. */
export const EntryVotes = ({ entry }: EntryRowPartProps) => (
  <div className="flex shrink-0 items-center gap-3 text-xs text-neutral-500">
    <EntryVoteButtons entry={entry} />
    <span className="flex items-center gap-1">
      <MessageCircle className="size-3.5" />
      {entry.comment_count ?? 0}
    </span>
  </div>
);
