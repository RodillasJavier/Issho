/**
 * src/services/supabase/anime.ts
 *
 * Queries over the anime table itself (not franchise groupings — see
 * franchises.ts for those).
 */
import supabase from "../../supabase-client";
import type { Anime, MediaType } from "../../types/database.types";

/**
 * Fetch anime details by ID.
 *
 * @param animeId uuid of the anime to fetch
 * @returns Anime details
 */
export const fetchAnime = async (animeId: string): Promise<Anime> => {
  const { data, error } = await supabase
    .from("anime")
    .select("*")
    .eq("id", animeId)
    .single();

  if (error) throw new Error(error.message);
  return data as Anime;
};

/**
 * Query key for the whole local catalog — anime and manga together. Every
 * surface that searches or browses it (the navbar search, /search, the Create
 * composer) shares this one fetch, and every write that imports a title
 * invalidates it. The key is deliberately not per-site: surfaces narrow the
 * cached rows with `ofMediaType`, so switching site never refetches.
 */
export const animeCatalogQueryKey = ["anime"] as const;

/**
 * Fetch every anime row, newest first. The catalog is small enough to search
 * in memory, which is what keeps the navbar search instant.
 *
 * @returns every anime in the database
 */
export const fetchAllAnime = async (): Promise<Anime[]> => {
  const { data, error } = await supabase
    .from("anime")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data as Anime[];
};

/**
 * Narrow catalog rows (or anything carrying a `media_type`) to one site.
 * Every read of the shared catalog that feeds a list, grid or picker goes
 * through this — a read that skips it shows manga on the anime site.
 *
 * @param rows rows from the shared `anime` table
 * @param mediaType the site being shown
 * @returns only that site's rows, in their original order
 */
export const ofMediaType = <T extends { media_type?: MediaType }>(
  rows: T[],
  mediaType: MediaType
): T[] =>
  // A row with no `media_type` is an anime, the column's own default — which
  // is every row, should this code ever reach a database without the column.
  rows.filter((row) => (row.media_type ?? "anime") === mediaType);
