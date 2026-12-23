/**
 * src/utils/calendar.ts
 *
 * The calendar's date and list logic, free of React. Days are the viewer's
 * own: every boundary is a local midnight built from calendar dates rather
 * than by adding 24 hours, so weeks with a DST change stay seven whole days.
 */
import {
  AIRING_FILTERS,
  AIRING_STATUS_LABELS,
  SEASONS,
} from "../constants/calendar";
import { anilistDisplayTitle } from "../api/animeMapping";
import type {
  AniListAiringEpisode,
  AniListCalendarMedia,
  AniListSeason,
} from "../services/anilistApi";
import type { AiringFilter, SeasonSort } from "../constants/calendar";

// #region Days
/** Local midnight `count` days after `date`'s day. */
export const addDays = (date: Date, count: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

/** The seven days, Monday first, of the week `date` falls in. */
export const weekOf = (date: Date): Date[] => {
  const sinceMonday = (date.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) =>
    addDays(date, index - sinceMonday)
  );
};

/** A local day as `YYYY-MM-DD`, the form kept in `?day=`. */
export const toDayKey = (date: Date): string =>
  [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

/** Local midnight of a `YYYY-MM-DD` day, or null if it isn't a real one. */
export const parseDayKey = (key: string | null): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!match) return null;
  const date = new Date(+match[1], +match[2] - 1, +match[3]);
  // Rejects overflow such as February 30, which Date rolls into March.
  return toDayKey(date) === key ? date : null;
};

/**
 * The viewer's timezone for display: "New York (EST)". The abbreviation is
 * the one in force on `date`, since DST changes it.
 */
export const timeZoneLabel = (date: Date): string => {
  const format = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" });
  const { timeZone } = format.resolvedOptions();
  const city = timeZone.split("/").pop()!.replaceAll("_", " ");
  const abbreviation = format
    .formatToParts(date)
    .find(({ type }) => type === "timeZoneName")?.value;
  return !abbreviation || abbreviation === city
    ? city
    : `${city} (${abbreviation})`;
};
// #endregion Days

// #region Episodes
/** Clock time in the viewer's locale: "5:06 PM". */
export const clockTime = (time: Date | number): string =>
  timeFormat.format(time);

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

/** One row on the schedule: an episode, or several released together. */
export interface EpisodeRelease {
  /** The first episode's schedule id. */
  id: number;
  airingAt: number;
  firstEpisode: number;
  lastEpisode: number;
  media: AniListAiringEpisode["media"];
}

export const episodeCount = (releases: EpisodeRelease[]): number =>
  releases.reduce(
    (sum, { firstEpisode, lastEpisode }) =>
      sum + lastEpisode - firstEpisode + 1,
    0
  );

/**
 * Collapse consecutive episodes of a show that come out at the same moment (a
 * streaming batch) into one release.
 */
export const toReleases = (
  episodes: AniListAiringEpisode[]
): EpisodeRelease[] => {
  const releases: EpisodeRelease[] = [];
  const latest = new Map<string, EpisodeRelease>();
  const ordered = [...episodes].sort(
    (a, b) => a.airingAt - b.airingAt || a.episode - b.episode
  );
  for (const { id, airingAt, episode, media } of ordered) {
    const key = `${media.id}@${airingAt}`;
    const previous = latest.get(key);
    if (previous && episode === previous.lastEpisode + 1) {
      previous.lastEpisode = episode;
      continue;
    }
    const release = {
      id,
      airingAt,
      firstEpisode: episode,
      lastEpisode: episode,
      media,
    };
    latest.set(key, release);
    releases.push(release);
  }
  return releases;
};

/** Releases by the local day they air on, keyed like `toDayKey`. */
export const groupByDay = (
  releases: EpisodeRelease[]
): Map<string, EpisodeRelease[]> => {
  const days = new Map<string, EpisodeRelease[]>();
  for (const release of releases) {
    const key = toDayKey(new Date(release.airingAt * 1000));
    const day = days.get(key);
    if (day) day.push(release);
    else days.set(key, [release]);
  }
  return days;
};

/** "Ep 12 / 25", "Ep 20" when the total isn't known, "Ep 1–7" for a batch. */
export const episodeLabel = ({
  firstEpisode,
  lastEpisode,
  media,
}: EpisodeRelease): string => {
  const episodes =
    firstEpisode === lastEpisode
      ? `${firstEpisode}`
      : `${firstEpisode}–${lastEpisode}`;
  return `Ep ${episodes}${media.episodes ? ` / ${media.episodes}` : ""}`;
};

/** Whether this is a show's last episode. A one-off has no finale. */
export const isFinale = ({ lastEpisode, media }: EpisodeRelease): boolean =>
  media.episodes != null &&
  media.episodes > 1 &&
  lastEpisode === media.episodes;

/** Time until `airingAt` ("in 2d 4h", "in 3h 5m", "in 12m"); null once aired. */
export const countdownLabel = (
  airingAt: number,
  now: number
): string | null => {
  const msLeft = airingAt * 1000 - now;
  if (msLeft <= 0) return null;
  // Rounded up, so it never reads "in 0m" before the episode is out.
  const minutes = Math.ceil(msLeft / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `in ${days}d ${hours}h`;
  if (hours > 0) return `in ${hours}h ${minutes % 60}m`;
  return `in ${minutes}m`;
};
// #endregion Episodes

// #region Seasons
/** The anime season a date falls in: three months each, from January. */
export const seasonOf = (
  date: Date
): { season: AniListSeason; year: number } => ({
  season: SEASONS[Math.floor(date.getMonth() / 3)].value,
  year: date.getFullYear(),
});

export const filterSeason = (
  media: AniListCalendarMedia[],
  { format, airing }: { format: string; airing: AiringFilter }
): AniListCalendarMedia[] => {
  const statuses = AIRING_FILTERS.find(
    ({ value }) => value === airing
  )?.statuses;
  return media.filter(
    (item) =>
      (format === "all" || item.format === format) &&
      (!statuses || statuses.includes(item.status ?? ""))
  );
};

/** Sorted copy; titles missing what's sorted on go last. */
export const sortSeason = (
  media: AniListCalendarMedia[],
  sort: SeasonSort
): AniListCalendarMedia[] => {
  const byTitle = (a: AniListCalendarMedia, b: AniListCalendarMedia) =>
    (anilistDisplayTitle(a) ?? "").localeCompare(anilistDisplayTitle(b) ?? "");
  if (sort === "title") return [...media].sort(byTitle);
  if (sort === "next") {
    // Not Infinity: two titles without a next episode would subtract to NaN.
    const airsAt = (item: AniListCalendarMedia) =>
      item.nextAiringEpisode?.airingAt ?? Number.MAX_SAFE_INTEGER;
    return [...media].sort((a, b) => airsAt(a) - airsAt(b) || byTitle(a, b));
  }

  const field = (
    {
      trending: "trending",
      popular: "popularity",
      score: "averageScore",
    } as const
  )[sort];
  return [...media].sort(
    (a, b) => (b[field] ?? -1) - (a[field] ?? -1) || byTitle(a, b)
  );
};

/**
 * A season card's one-line schedule: the next episode and when ("Ep 13 · Sat"
 * within a week, "Ep 13 · Jan 5" beyond), else where the show stands.
 */
export const nextEpisodeLabel = (
  media: AniListCalendarMedia,
  now: number
): string | null => {
  const next = media.nextAiringEpisode;
  if (!next || next.airingAt * 1000 <= now) {
    return media.status ? (AIRING_STATUS_LABELS[media.status] ?? null) : null;
  }
  const date = new Date(next.airingAt * 1000);
  // Six days out at most, so a weekday name is never ambiguous.
  const thisWeek = date < addDays(new Date(now), 7);
  const day = date.toLocaleDateString(
    undefined,
    thisWeek ? { weekday: "short" } : { month: "short", day: "numeric" }
  );
  return `Ep ${next.episode} · ${day}`;
};
// #endregion Seasons
