/**
 * src/components/EntryPosterCard.tsx
 *
 * The feed's "Cards" layout: one poster per entry. At rest it shows the art,
 * the author top right, and the title over status (left) and rating (right)
 * at the bottom. Hover never moves any of that, it only adds: a review's text
 * fills the dimmed middle, or a status update's sentence ("mika is watching")
 * fades in on a band behind the bottom block. Touch screens never hover, so
 * there the time shows at rest; the review text stays a reveal, one tap from
 * the entry page. Votes live on the entry page and in the List layout, not
 * here.
 */
import { Link } from "react-router";
import { Star } from "lucide-react";
import {
  STATUS_ACCENT_TEXT,
  STATUS_VERBS,
  statusLabel,
} from "../constants/animeStatus";
import { getEntryTypeLabel, getEntryVerbPhrase } from "../constants/entryTypes";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../styles/tokens";
import {
  getEntryAnimeTitle,
  getEntryCoverUrl,
  getEntryAuthorLabel,
  getEntryMediaType,
} from "../utils/entryDisplay";
import { formatRelativeTime } from "../utils/formatRelativeTime";
import { EntryAuthorAvatar } from "./EntryAuthorAvatar";
import {
  hasAuthor,
  type Entry,
  type PublicEntry,
} from "../types/database.types";
import { ScoreText } from "./ScoreText";

interface EntryPosterCardProps {
  entry: Entry | PublicEntry;
}

// Hover and keyboard focus reveal the same layer.
const REVEAL =
  "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100";

export const EntryPosterCard = ({ entry }: EntryPosterCardProps) => {
  const { user } = useAuth();
  const authorLabel = getEntryAuthorLabel(entry, user?.id);
  const isYou = hasAuthor(entry) && entry.user_id === user?.id;

  const title = getEntryAnimeTitle(entry);
  const coverUrl = getEntryCoverUrl(entry);
  const status = entry.status_value;
  const media = getEntryMediaType(entry);
  // Anything with text gets the quote treatment; the rest get the band.
  const hasQuote = !!entry.content;
  const verb = status
    ? STATUS_VERBS[media][status][isYou ? "you" : "other"]
    : getEntryVerbPhrase(entry.entry_type);

  return (
    <Link
      to={`/entry/${entry.id}`}
      className="group relative block aspect-2/3 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900 transition-colors hover:border-rose-400/50 focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
    >
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(
            "absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-104 group-focus-visible:scale-104",
            hasQuote && "group-hover:opacity-25 group-focus-visible:opacity-25"
          )}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-neutral-600">
          No Image
        </div>
      )}

      {/* Author — always top right; the time joins it on hover (always, on touch) */}
      <span className="absolute top-2.5 right-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full bg-black/70 py-0.5 pr-2.5 pl-0.5 text-xs font-semibold text-white">
        <EntryAuthorAvatar entry={entry} size="xs" />
        <span className="min-w-0 truncate">{authorLabel}</span>
        <time className="hidden shrink-0 font-normal text-neutral-300 group-hover:inline group-focus-visible:inline pointer-coarse:inline">
          · {formatRelativeTime(entry.created_at)}
        </time>
      </span>

      {hasQuote && (
        <div
          className={cn(
            "absolute inset-x-3.5 top-11 bottom-24 flex flex-col justify-center gap-2.5 overflow-hidden transition-opacity duration-200",
            REVEAL
          )}
        >
          <span
            aria-hidden
            className="font-serif text-3xl leading-4 text-rose-400"
          >
            “
          </span>
          <p className="line-clamp-3 text-sm font-medium text-white sm:line-clamp-6">
            {entry.content}
          </p>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent px-3 pt-10 pb-3">
        <div className="relative flex flex-col gap-2">
          {!hasQuote && (
            <>
              <span
                aria-hidden
                className={cn(
                  "absolute -inset-x-3 -top-8.5 -bottom-3 border-t-2 border-current bg-black/90 transition-opacity duration-200",
                  status ? STATUS_ACCENT_TEXT[status] : "text-rose-400",
                  REVEAL
                )}
              />
              {/* aria-hidden: the chip and status already say this, and the
                  link's name would otherwise read the author twice */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 bottom-full mb-2 truncate text-xs text-neutral-300 transition-opacity duration-200",
                  REVEAL
                )}
              >
                {authorLabel} {verb}
              </span>
            </>
          )}

          <span className="relative line-clamp-2 text-base/5 font-semibold text-white">
            {title}
          </span>

          <div className="relative flex items-center gap-2.5 text-xs font-bold">
            {status ? (
              <span
                className={cn(
                  "flex items-center gap-1.5",
                  STATUS_ACCENT_TEXT[status]
                )}
              >
                <span className="size-1.5 rounded-full bg-current" />
                {statusLabel(status, media)}
              </span>
            ) : (
              <span className="text-rose-400">
                {getEntryTypeLabel(entry.entry_type)}
              </span>
            )}
            {entry.score_value && (
              <span className="ml-auto flex items-center gap-1 text-yellow-400">
                <Star className="size-3 fill-current" aria-hidden />
                <ScoreText score={entry.score_value} showMax={false} />
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
};
