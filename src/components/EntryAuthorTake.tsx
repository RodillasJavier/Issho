/**
 * src/components/EntryAuthorTake.tsx
 *
 * The entry page's "author's take" card: the author's status and rating for
 * what the post is about, series progress for multi-season franchises, and a
 * footer slot for the reactions. Purely presentational — EntryDetail resolves
 * which values are live (from the author's list) and which are frozen post
 * values, and passes them in.
 *
 * On your own entry the status is passed as `statusControl` (your list
 * button), so the card doubles as the place you edit it; everyone else sees a
 * static badge.
 */
import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import { cn, surface, text } from "../styles/tokens";
import { ScoreText } from "./ScoreText";
import { WatchStatusBadge } from "./WatchStatusBadge";
import { Skeleton } from "./ui/Skeleton";
import type { AnimeStatus, MediaType } from "../types/database.types";

// #region Types
export interface SeriesProgress {
  /**
   * The author's series-level status and rating, as a "Series" row. Omitted
   * for a series entry, where they are already the card's main values.
   * `status: null` means the author doesn't track the series; `pending`
   * means that isn't known yet.
   */
  row?: {
    status: AnimeStatus | null;
    score: number | null;
    pending?: boolean;
  };
  completed: number;
  total: number;
}

interface EntryAuthorTakeProps {
  heading: string;
  status: AnimeStatus | null;
  /** Replaces the status badge (the viewer's own list button). */
  statusControl?: ReactNode;
  score: number | null;
  /**
   * The author's live values are still loading: show placeholders rather
   * than the frozen post values, which would flash and then change.
   */
  pending?: boolean;
  /** Fine print under the values: where they come from. */
  sourceNote?: string;
  /** The values are frozen post values because the author dropped the anime. */
  frozenNote?: string;
  /** Series row, for multi-season franchises only. */
  series?: SeriesProgress;
  /** Footer, under a divider — the reactions. */
  children?: ReactNode;
  /** The title's medium, for the status wording. */
  media: MediaType;
}
// #endregion Types

// #region Render
export const EntryAuthorTake = ({
  heading,
  status,
  statusControl,
  score,
  pending = false,
  sourceNote,
  frozenNote,
  series,
  children,
  media,
}: EntryAuthorTakeProps) => (
  <section className={cn(surface.card, "p-5")}>
    <h2 className={text.label}>{heading}</h2>

    {statusControl ? (
      <div className="mt-4">
        <p className="mb-2 text-sm text-content-muted">Status</p>
        {statusControl}
      </div>
    ) : (
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm text-content-muted">Status</span>
        {pending ? (
          <Skeleton className="h-6 w-20" />
        ) : status ? (
          <WatchStatusBadge status={status} media={media} size="md" />
        ) : (
          <span className="font-mono text-content-faint">—</span>
        )}
      </div>
    )}

    <div className="mt-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-content-muted">Rating</span>
        {pending ? (
          <Skeleton className="h-7 w-14" />
        ) : score ? (
          <span className="font-mono text-2xl font-semibold text-accent-line">
            <ScoreText
              score={score}
              maxClassName="ml-1 font-sans text-sm font-normal text-content-subtle"
            />
          </span>
        ) : (
          <span className="font-mono text-xl text-content-faint">—</span>
        )}
      </div>
      {score && !pending ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${score}%` }}
          />
        </div>
      ) : null}
    </div>

    {series && (
      <div className="mt-4 border-t border-line-subtle pt-4">
        {series.row && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-sm text-content-muted">Series</span>
            {series.row.pending ? (
              <Skeleton className="h-6 w-20" />
            ) : (
              <span className="flex items-center gap-2">
                {series.row.score ? (
                  <span className="font-mono text-sm text-content">
                    <ScoreText score={series.row.score} />
                  </span>
                ) : null}
                {series.row.status ? (
                  <WatchStatusBadge
                    status={series.row.status}
                    media="anime"
                    size="md"
                  />
                ) : (
                  <span className="text-xs text-content-subtle">
                    Not tracked
                  </span>
                )}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-content-muted">Seasons completed</span>
          <span className="font-mono text-content">
            {series.completed} / {series.total}
          </span>
        </div>
        <div
          className="mt-2 flex gap-1"
          role="img"
          aria-label={`${series.completed} of ${series.total} seasons completed`}
        >
          {Array.from({ length: series.total }, (_, index) => (
            <span
              key={index}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                index < series.completed ? "bg-success" : "bg-line"
              )}
            />
          ))}
        </div>
      </div>
    )}

    {frozenNote ? (
      <p className="mt-4 flex gap-2 rounded-lg border border-dashed border-line-strong px-3 py-2.5 text-xs leading-5 text-content-muted">
        <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {frozenNote}
      </p>
    ) : sourceNote ? (
      <p className={cn(text.hint, "mt-4")}>{sourceNote}</p>
    ) : null}

    {children && (
      <div className="mt-4 border-t border-line-subtle pt-4">{children}</div>
    )}
  </section>
);
// #endregion Render
