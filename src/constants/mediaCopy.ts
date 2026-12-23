/**
 * src/constants/mediaCopy.ts
 *
 * The words that differ between Issho's two sites. Components are shared; a
 * surface reads its nouns from here (keyed by `useMediaMode().mode`, or by a
 * row's own `media_type` where it shows one particular title) instead of
 * branching on the medium itself. Status wording lives beside the statuses in
 * animeStatus.ts, and list-entry wording in listEntry.ts.
 */
import type { Anime, MediaType } from "../types/database.types";

interface MediaCopy {
  /** Lower-case, and its own plural: "anime", "manga". */
  noun: string;
  /** With its article, for "Pick …": "an anime", "a manga". */
  aNoun: string;
  /** What you do with it, for sentences: "watching", "reading". */
  doing: string;
  /** Eyebrow over a title's detail page. */
  detailEyebrow: string;
  /** "this season" / "this manga", for the detail page's empty states. */
  thisTitle: string;
  /** Eyebrow and heading over a profile's list. */
  listEyebrow: string;
  listTitle: string;
  /** Blurb under the /search page title. */
  browseSubtitle: string;
  /** Subtitle of the Create page. */
  composeSubtitle: string;
  /** Placeholder in the composer's title picker. */
  pickerPlaceholder: string;
  /** What the browse grid counts, one and many: anime groups into franchises. */
  browseUnit: string;
  browseUnits: string;
  /** Heading over a title's description on a post's page. */
  aboutHeading: string;
  /** Accessible name of the status radio group. */
  statusGroupLabel: string;
}

export const MEDIA_COPY: Record<MediaType, MediaCopy> = {
  anime: {
    noun: "anime",
    aNoun: "an anime",
    doing: "watching",
    detailEyebrow: "Season",
    thisTitle: "this season",
    listEyebrow: "Watchlist",
    listTitle: "Anime List",
    browseSubtitle:
      "Every show in Issho, grouped into series. Search from the bar above to find anything else — whatever you add drops straight into your list.",
    composeSubtitle:
      "Pick a season or a whole series, mark where you are, and add your thoughts.",
    pickerPlaceholder: "Search by title, season, or alternate name",
    browseUnit: "franchise",
    browseUnits: "franchises",
    aboutHeading: "About the show",
    statusGroupLabel: "Watch status",
  },
  manga: {
    noun: "manga",
    aNoun: "a manga",
    doing: "reading",
    detailEyebrow: "Manga",
    thisTitle: "this manga",
    listEyebrow: "Reading list",
    listTitle: "Manga List",
    browseSubtitle:
      "Every manga in Issho. Search from the bar above to find anything else. Whatever you add drops straight into your list.",
    composeSubtitle: "Pick a manga, mark where you are, and add your thoughts.",
    pickerPlaceholder: "Search by title or alternate name",
    browseUnit: "title",
    browseUnits: "titles",
    aboutHeading: "About the manga",
    statusGroupLabel: "Reading status",
  },
};

/** "1 chapter", "12 chapters". */
export const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/**
 * How long a title is, in its medium's own unit: episodes for anime; for
 * manga, chapters, else volumes (an unfinished manga has neither on AniList).
 *
 * @param title the row's counts and medium
 * @param short "12 eps" / "327 ch" rather than "12 episodes" / "327 chapters"
 * @returns the length label, or null when nothing is known
 */
export const lengthLabel = (
  title: {
    media_type?: MediaType;
    episode_count?: number | null;
    chapter_count?: number | null;
    volume_count?: number | null;
  },
  short = false
): string | null => {
  if (title.media_type === "manga") {
    if (title.chapter_count) {
      return short
        ? `${title.chapter_count} ch`
        : plural(title.chapter_count, "chapter", "chapters");
    }
    if (title.volume_count) {
      return short
        ? `${title.volume_count} vol`
        : plural(title.volume_count, "volume", "volumes");
    }
    return null;
  }
  if (!title.episode_count) return null;
  return short
    ? plural(title.episode_count, "ep", "eps")
    : plural(title.episode_count, "episode", "episodes");
};

/**
 * A manga's length line for a card: "327 chapters · 37 volumes". AniList
 * leaves both counts null while a manga is still publishing, so the line
 * falls back to its status ("Publishing · 14 volumes", or just "Publishing").
 *
 * @param title the manga row
 * @returns the line, or null when nothing at all is known
 */
export const mangaLengthLine = (title: {
  chapter_count: number | null;
  volume_count: number | null;
  status: string | null;
}): string | null => {
  const parts = [
    title.chapter_count
      ? plural(title.chapter_count, "chapter", "chapters")
      : title.status,
    title.volume_count ? plural(title.volume_count, "volume", "volumes") : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/**
 * The length stats in a title's detail sidebar: episodes for an anime,
 * chapters and volumes for a manga. An unknown count shows as a dash.
 */
export const detailStats = (
  title: Pick<
    Anime,
    "media_type" | "episode_count" | "chapter_count" | "volume_count"
  >
): { label: string; value: number | string }[] =>
  title.media_type === "manga"
    ? [
        { label: "Chapters", value: title.chapter_count ?? "—" },
        { label: "Volumes", value: title.volume_count ?? "—" },
      ]
    : [{ label: "Episodes", value: title.episode_count ?? "—" }];
