/**
 * src/api/watchlist.ts
 *
 * Bridges an AniList search result straight into a user's watchlist: imports
 * the title (and its franchise backbone) into the local database if needed,
 * then adds it to the user's list. Lets the UI hide the separate "add to
 * database" step behind a single "add to list" action.
 */
import { importAnimeFromAniList } from "./animeImport";
import { animeCatalogQueryKey } from "../services/supabase/anime";
import {
  addListEntry,
  listInvalidationKeys,
  removeListEntry,
  updateListEntry,
} from "../services/supabase/userLists";
import type { Anime, AnimeStatus } from "../types/database.types";
import type { ListEntry } from "../types/listEntry";

/**
 * Import an AniList title (idempotent — reuses the existing row if already
 * present, refreshing stale data) and add it to the user's list.
 *
 * Goes through addListEntry rather than the anime service directly, so the
 * franchise this season belongs to lands on the user's profile too — the
 * import has just pulled in its whole backbone, and adding one season of a
 * show means you're watching the show.
 *
 * @param anilistId AniList media id
 * @param userId uuid of the user
 * @param status status to set for the new list entry
 * @returns the newly created list entry
 */
export const addAniListAnimeToList = async (
  anilistId: number,
  userId: string,
  status: AnimeStatus
): Promise<ListEntry> => {
  const anime = await importAnimeFromAniList(anilistId);
  return addListEntry({ kind: "anime", anime_id: anime.id }, userId, status, {
    announce: true,
  });
};

/**
 * How a status button writes one AniList title's list slot, whether or not
 * Issho has the title yet: adding one it doesn't have imports it first. Adds
 * and changes post to the feed. Spread into `useListStatusMutations` or
 * `useListStatusEntry`.
 *
 * @param anime the title's local row, or null when it isn't imported
 * @param anilistId AniList media id; only needed when `anime` is null
 * @param userId uuid of the signed-in user (nothing is written without one)
 */
export const titleStatusWrites = ({
  anime,
  anilistId,
  userId,
}: {
  anime: Anime | null;
  anilistId: number | null;
  userId: string | undefined;
}) => ({
  addEntry: (status: AnimeStatus): Promise<ListEntry> =>
    anime
      ? addListEntry({ kind: "anime", anime_id: anime.id }, userId!, status, {
          announce: true,
        })
      : addAniListAnimeToList(anilistId!, userId!, status),
  updateEntry: (entry: ListEntry, status: AnimeStatus) =>
    updateListEntry(entry, { status }, { announce: true }),
  removeEntry: removeListEntry,
  invalidateKeys: [
    ...listInvalidationKeys(userId),
    ["entries"],
    // Only an import changes the catalog.
    ...(anime ? [] : [animeCatalogQueryKey]),
  ],
});
