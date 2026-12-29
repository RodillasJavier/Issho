/**
 * src/services/supabase/franchises.ts
 *
 * Queries over franchise groupings of the anime table.
 */
import supabase from "../../supabase-client";
import type { Anime, Franchise } from "../../types/database.types";
import { byYear } from "../../utils/franchise";

/**
 * Fetch several franchises' derived metadata in one round trip.
 *
 * @param anilistRootIds AniList ids of the chain roots
 * @returns the matching franchise rows
 */
export const fetchFranchises = async (
  anilistRootIds: number[]
): Promise<Franchise[]> => {
  if (anilistRootIds.length === 0) return [];

  const { data, error } = await supabase
    .from("franchises")
    .select("*")
    .in("anilist_root_id", anilistRootIds);

  if (error) throw new Error(error.message);
  return (data ?? []) as Franchise[];
};

/**
 * Look up the `franchises` rows behind a set of posts, keyed by franchise. A
 * post's own join only reaches the one season it is anchored to, which can't
 * name or depict the series. Decoration only, so a failed lookup is logged and
 * the posts fall back to that season rather than failing with it.
 *
 * @param posts anything carrying an optional franchise_key
 */
export const fetchFranchisesByKey = async (
  posts: { franchise_key: number | null }[]
): Promise<Map<number, Franchise>> => {
  const keys = [
    ...new Set(
      posts
        .map((post) => post.franchise_key)
        .filter((key): key is number => key != null)
    ),
  ];
  try {
    const franchises = await fetchFranchises(keys);
    return new Map(franchises.map((row) => [row.anilist_root_id, row]));
  } catch (error) {
    console.error(error);
    return new Map();
  }
};

/**
 * Fetch several franchises' genres in one round trip. The `franchises` view
 * doesn't carry them, so they come off the member rows.
 *
 * @param franchiseKeys shared franchise keys (AniList ids of the chain roots)
 * @returns one row per member anime
 */
export const fetchFranchiseGenres = async (
  franchiseKeys: number[]
): Promise<Pick<Anime, "franchise_key" | "genres">[]> => {
  if (franchiseKeys.length === 0) return [];

  const { data, error } = await supabase
    .from("anime")
    .select("franchise_key, genres")
    .in("franchise_key", franchiseKeys);

  if (error) throw new Error(error.message);
  return data ?? [];
};

/**
 * Fetch all anime rows sharing a franchise key, in release order. Sorted
 * here because the tie-break between same-year entries (see `byYear`) can't be
 * expressed to PostgREST.
 *
 * @param franchiseKey shared franchise key (AniList id of the backbone root)
 * @returns member anime rows
 */
export const fetchFranchiseMembers = async (
  franchiseKey: number
): Promise<Anime[]> => {
  const { data, error } = await supabase
    .from("anime")
    .select("*")
    .eq("franchise_key", franchiseKey);

  if (error) throw new Error(error.message);
  return (data as Anime[]).sort(byYear);
};
