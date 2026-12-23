/**
 * src/components/calendar/EpisodeRow.tsx
 *
 * One episode on the week schedule: when it airs, what it is, how long until
 * it's out, and the viewer's status for the show. One row from `sm` up; below
 * that the same cells stack beside the poster.
 */
import { CalendarStatusButton } from "./CalendarStatusButton";
import { CalendarTitle } from "./CalendarTitle";
import { anilistDisplayTitle } from "../../api/animeMapping";
import { formatLabel } from "../../constants/animeFormat";
import { animeDetailPath } from "../../utils/anime";
import {
  clockTime,
  countdownLabel,
  episodeLabel,
  isFinale,
  type EpisodeRelease,
} from "../../utils/calendar";
import { cn, radius } from "../../styles/tokens";
import type { CalendarMatches } from "../../hooks/useCalendarMatches";

interface EpisodeRowProps {
  release: EpisodeRelease;
  now: number;
  matches: CalendarMatches;
  opening: boolean;
  onOpen: () => void;
}

export const EpisodeRow = ({
  release,
  now,
  matches,
  opening,
  onOpen,
}: EpisodeRowProps) => {
  const { media, airingAt } = release;
  const title = anilistDisplayTitle(media) ?? "Unknown anime";
  const countdown = countdownLabel(airingAt, now);
  const aired = countdown === null;
  const airsAt = new Date(airingAt * 1000);
  const anime = matches.animeOf(media.id);
  const format = formatLabel(media.format);

  return (
    <article
      className={cn(
        "grid grid-cols-[3rem_1fr_auto] items-center gap-x-3 gap-y-1.5 border border-neutral-800 bg-neutral-950 p-2.5",
        "sm:grid-cols-[4.5rem_2.5rem_1fr_5.5rem_7.75rem] sm:gap-x-4 sm:gap-y-0.5 sm:px-4 sm:py-2",
        radius.inset
      )}
    >
      <time
        dateTime={airsAt.toISOString()}
        className={cn(
          "col-start-2 row-start-1 font-mono text-xs sm:col-start-1 sm:row-span-2 sm:text-sm",
          aired ? "text-zinc-300" : "text-content"
        )}
      >
        {clockTime(airsAt)}
      </time>

      <div
        className={cn(
          "col-start-1 row-span-3 row-start-1 h-18 w-12 overflow-hidden rounded bg-line",
          "sm:col-start-2 sm:row-span-2 sm:h-15 sm:w-10",
          aired && "opacity-60"
        )}
      >
        {media.coverImage.large && (
          <img
            src={media.coverImage.large}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        )}
      </div>

      <h3 className="col-span-2 col-start-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:self-end">
        <CalendarTitle
          title={title}
          href={anime && animeDetailPath(anime)}
          opening={opening}
          onOpen={onOpen}
          className={cn(
            "line-clamp-2 text-sm sm:line-clamp-1 sm:text-base",
            aired ? "text-zinc-300" : "text-content"
          )}
        />
      </h3>

      <p className="col-start-2 row-start-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-muted sm:col-start-3 sm:row-start-2 sm:self-start sm:text-sm">
        <span>{episodeLabel(release)}</span>
        {format && (
          <span className="hidden sm:inline">
            <span aria-hidden>· </span>
            {format}
          </span>
        )}
        {isFinale(release) && (
          <span className="rounded border border-accent-line/40 px-1.5 text-xs font-semibold text-accent-text-hover">
            Finale
          </span>
        )}
      </p>

      <span
        className={cn(
          "col-start-3 row-start-1 text-right font-mono text-xs whitespace-nowrap sm:col-start-4 sm:row-span-2 sm:text-sm",
          aired ? "text-content-muted" : "text-accent-text-hover"
        )}
      >
        {countdown ?? "Aired"}
      </span>

      <div className="col-start-3 row-start-3 w-28 sm:col-start-5 sm:row-span-2 sm:row-start-1 sm:w-auto">
        <CalendarStatusButton
          anilistId={media.id}
          title={title}
          matches={matches}
          menuSide="below"
        />
      </div>
    </article>
  );
};
