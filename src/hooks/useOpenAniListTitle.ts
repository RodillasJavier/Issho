/**
 * src/hooks/useOpenAniListTitle.ts
 *
 * Opens an AniList title Issho has no page for yet: imports it first (the
 * same idempotent upsert as adding it to a list), then goes to the new
 * title's page. Shared by the search suggestions and the calendar.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { importAnimeFromAniList } from "../api/animeImport";
import { animeCatalogQueryKey } from "../services/supabase/anime";
import { animeDetailPath } from "../utils/anime";

/**
 * @param active whether the surface the titles live in is still open. An
 *   import that resolves after it closed (or unmounted) lands quietly
 *   instead of yanking the viewer to the title's page.
 * @param place what the surface is showing, for one that stays open while its
 *   content changes (the calendar's days and filters). An import only
 *   navigates while its viewer is still where they opened it.
 */
export function useOpenAniListTitle(active = true, place = "") {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  // Titles being imported, each with the ticket of its latest open. A ref,
  // not `openingId`: a quick double click lands before the re-render that
  // would show the state, and each import walks the whole sequel chain on
  // AniList's rate-limited API (sleeping out any 429), so it can be slow.
  const importing = useRef(new Map<number, number>());
  // Bumped by every open; an import only navigates if its title was the last
  // thing opened.
  const latestOpen = useRef(0);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
    return () => {
      activeRef.current = false;
    };
  }, [active]);

  const placeRef = useRef(place);
  useEffect(() => {
    placeRef.current = place;
  }, [place]);
  // The place each running import was last opened from.
  const openedFrom = useRef(new Map<number, string>());

  /** Something else was opened: a running import no longer navigates. */
  const supersede = () => {
    latestOpen.current += 1;
    setOpeningId(null);
  };

  /** @param onOpened called just before navigating to the title */
  const open = async (anilistId: number, onOpened?: () => void) => {
    // A different title supersedes an earlier import. Re-opening one that's
    // still importing (a double click, or back to it after trying another)
    // makes it the latest again without starting a second import.
    const alreadyImporting = importing.current.has(anilistId);
    importing.current.set(anilistId, ++latestOpen.current);
    openedFrom.current.set(anilistId, place);
    setOpeningId(anilistId);
    setOpenError(null);
    if (alreadyImporting) return;

    const isLatest = () =>
      importing.current.get(anilistId) === latestOpen.current;
    const isSamePlace = () =>
      openedFrom.current.get(anilistId) === placeRef.current;
    try {
      const anime = await importAnimeFromAniList(anilistId);
      queryClient.invalidateQueries({
        queryKey: animeCatalogQueryKey,
        exact: true,
      });
      // The viewer moved on while it imported (closed the surface, changed
      // what it shows, or opened something else): the title is in Issho now,
      // but taking them there would be a surprise.
      if (!activeRef.current || !isLatest() || !isSamePlace()) return;
      onOpened?.();
      navigate(animeDetailPath(anime));
    } catch (error) {
      console.error("Error importing anime from AniList:", error);
      if (isLatest() && isSamePlace()) {
        setOpenError("Couldn't open that title. Try again in a moment.");
      }
    } finally {
      // A superseded import mustn't clear the newer one's spinner.
      if (isLatest()) setOpeningId(null);
      importing.current.delete(anilistId);
    }
  };

  return { open, supersede, openingId, openError } as const;
}
