/**
 * src/hooks/useAnimeCatalog.ts
 *
 * The whole local catalog, from the one shared fetch (`animeCatalogQueryKey`)
 * behind the search and the calendar.
 */
import { useQuery } from "@tanstack/react-query";
import {
  animeCatalogQueryKey,
  fetchAllAnime,
} from "../services/supabase/anime";
import type { Anime } from "../types/database.types";

export const useAnimeCatalog = (enabled = true) =>
  useQuery<Anime[], Error>({
    queryKey: animeCatalogQueryKey,
    queryFn: fetchAllAnime,
    enabled,
    // Every import invalidates it, so there's no need to refetch the whole
    // catalog each time something that reads it opens.
    staleTime: 5 * 60 * 1000,
  });
