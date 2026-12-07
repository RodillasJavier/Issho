/**
 * src/services/supabase/anime.ts
 *
 * Queries over the anime table itself (not franchise groupings — see
 * franchises.ts for those).
 */
import supabase from "../../supabase-client";
import type { Anime } from "../../types/database.types";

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
 * Query key for the whole local catalog. Every surface that searches or
 * browses it (the navbar search, /search, the Create composer) shares this
 * one fetch, and every write that imports anime invalidates it.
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
