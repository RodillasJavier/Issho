/**
 * src/utils/entryDisplay.ts
 *
 * How an entry names its show and its author. Shared by every entry card and
 * row so they can't drift.
 */
import {
  hasAuthor,
  type Anime,
  type Entry,
  type Franchise,
  type MediaType,
  type PublicEntry,
} from "../types/database.types";

/** The slice of an entry its title is derived from — any join that carries
 * these fields can be named, not just a full feed entry. */
type TitledEntry = Pick<Entry, "franchise_key"> & {
  anime?: Pick<Anime, "name" | "franchise_title"> | null;
  franchise?: Pick<Franchise, "display_title">;
};

/**
 * Which site an entry belongs to, read off its joined title. An entry whose
 * title didn't join is treated as anime, the column's own default.
 */
export const getEntryMediaType = (entry: Entry | PublicEntry): MediaType =>
  entry.anime?.media_type ?? "anime";

/**
 * Narrow a feed to one site. The signed-in feed is fetched once for both
 * sites (its cache key has to stay exact for the vote/comment patches), so
 * every surface built on it splits it here. Display logic over rows the
 * viewer could already read — not a privacy boundary.
 *
 * @param entries entries from the shared feed fetch
 * @param mediaType the site being shown
 * @returns that site's entries, in their original order
 */
export const entriesForMedia = <T extends Entry | PublicEntry>(
  entries: T[],
  mediaType: MediaType
): T[] => entries.filter((entry) => getEntryMediaType(entry) === mediaType);

/**
 * The anime title an entry headlines with. A series-level entry is about the
 * whole franchise, so it shows the series' display title rather than its
 * anchor season's name. The stored franchise_title is only a fallback: it is
 * the chain root's name, which can be a prequel special.
 */
export const getEntryAnimeTitle = (entry: TitledEntry): string =>
  (entry.franchise_key
    ? (entry.franchise?.display_title ??
      entry.anime?.franchise_title ??
      entry.anime?.name)
    : entry.anime?.name) ?? "Unknown Anime";

/** The poster an entry is shown with, matching `getEntryAnimeTitle`. */
export const getEntryCoverUrl = (entry: Entry | PublicEntry): string | null =>
  (entry.franchise_key ? entry.franchise?.cover_image_url : null) ??
  entry.anime?.cover_image_url ??
  null;

/** "Anonymous" on the public feed, "You" for the viewer, else the username. */
export const getEntryAuthorLabel = (
  entry: Entry | PublicEntry,
  viewerId: string | undefined
): string => {
  if (!hasAuthor(entry)) return "Anonymous";
  if (entry.user_id === viewerId) return "You";
  return entry.profile?.username ?? "Unknown";
};
