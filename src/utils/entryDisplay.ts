/**
 * src/utils/entryDisplay.ts
 *
 * How an entry names its show and its author. Shared by every entry card and
 * row so they can't drift.
 */
import {
  hasAuthor,
  type Entry,
  type PublicEntry,
} from "../types/database.types";

/**
 * The anime title an entry headlines with. A series-level entry is about the
 * whole franchise, so it shows the franchise title rather than its anchor
 * season's name.
 */
export const getEntryAnimeTitle = (entry: Entry | PublicEntry): string =>
  (entry.franchise_key
    ? (entry.anime?.franchise_title ?? entry.anime?.name)
    : entry.anime?.name) ?? "Unknown Anime";

/** "Anonymous" on the public feed, "You" for the viewer, else the username. */
export const getEntryAuthorLabel = (
  entry: Entry | PublicEntry,
  viewerId: string | undefined
): string => {
  if (!hasAuthor(entry)) return "Anonymous";
  if (entry.user_id === viewerId) return "You";
  return entry.profile?.username ?? "Unknown";
};
