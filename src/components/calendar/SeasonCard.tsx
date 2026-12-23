/**
 * src/components/calendar/SeasonCard.tsx
 *
 * One title in the season lineup: poster with its next episode, format and
 * length, AniList score, and the viewer's status.
 */
import { CalendarStatusButton } from "./CalendarStatusButton";
import { CalendarTitle } from "./CalendarTitle";
import { anilistDisplayTitle } from "../../api/animeMapping";
import { formatLabel } from "../../constants/animeFormat";
import { lengthLabel } from "../../constants/mediaCopy";
import { animeDetailPath, joinMeta } from "../../utils/anime";
import { nextEpisodeLabel } from "../../utils/calendar";
import { cn } from "../../styles/tokens";
import type { AniListCalendarMedia } from "../../services/anilistApi";
import type { CalendarMatches } from "../../hooks/useCalendarMatches";

interface SeasonCardProps {
  media: AniListCalendarMedia;
  now: number;
  matches: CalendarMatches;
  opening: boolean;
  onOpen: () => void;
}

export const SeasonCard = ({
  media,
  now,
  matches,
  opening,
  onOpen,
}: SeasonCardProps) => {
  const title = anilistDisplayTitle(media) ?? "Unknown anime";
  const anime = matches.animeOf(media.id);
  const schedule = nextEpisodeLabel(media, now);

  return (
    // No overflow-hidden: the status picker may be wider than a phone's card.
    <article className="flex flex-col rounded-xl border border-line bg-field">
      <div className="relative aspect-2/3 overflow-hidden rounded-t-xl bg-line-subtle">
        {media.coverImage.large && (
          <img
            src={media.coverImage.large}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        )}
        {schedule && (
          <span
            className={cn(
              "absolute bottom-2 left-2 rounded-md bg-black/80 px-2 py-1 font-mono text-xs",
              media.nextAiringEpisode
                ? "text-accent-text-hover"
                : "text-zinc-300"
            )}
          >
            {schedule}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-3.5">
        <h3 className="min-w-0">
          <CalendarTitle
            title={title}
            href={anime && animeDetailPath(anime)}
            opening={opening}
            onOpen={onOpen}
            className="line-clamp-2 text-sm text-zinc-100 sm:text-base"
          />
        </h3>
        <p className="flex flex-wrap justify-between gap-x-2 text-xs text-content-muted sm:text-sm">
          <span>
            {joinMeta([
              formatLabel(media.format),
              lengthLabel({ episode_count: media.episodes }, true),
            ])}
          </span>
          {media.averageScore != null && (
            <span className="font-semibold text-yellow-500">
              <span className="sr-only">AniList score </span>
              {media.averageScore}%
            </span>
          )}
        </p>
        <div className="mt-auto">
          <CalendarStatusButton
            anilistId={media.id}
            title={title}
            matches={matches}
            menuSide="above"
          />
        </div>
      </div>
    </article>
  );
};
