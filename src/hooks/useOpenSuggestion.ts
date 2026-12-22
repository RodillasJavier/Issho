/**
 * src/hooks/useOpenSuggestion.ts
 *
 * What "opening" a search suggestion does, shared by click and ↵ in both the
 * desktop dropdown and the mobile sheet. Local rows and "See all" are plain
 * navigations; an AniList row has no page until it's imported, so it imports
 * first (the same idempotent upsert as adding it to a list) and then opens
 * the new anime page. The committed term goes into recent searches.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { importAnimeFromAniList } from "../api/animeImport";
import { animeCatalogQueryKey } from "../services/supabase/anime";
import { animeDetailPath } from "../utils/anime";
import type { SearchSuggestion } from "../utils/searchSuggestions";

/**
 * @param onCommit records the searched term (recent searches)
 * @param active whether the surface the rows live in is still open — an
 *   import that resolves after it closed (Esc, Cancel, a link elsewhere)
 *   lands quietly instead of yanking the viewer to the title's page
 */
export function useOpenSuggestion(
  onCommit: (term: string) => void,
  active: boolean
) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  // Suggestions being imported, each with the ticket of its latest open. A
  // ref, not `openingId`: a quick double click lands before the re-render
  // that would show the state, and each import walks the whole sequel chain
  // on AniList's rate-limited API (sleeping out any 429), so it can be slow.
  const importing = useRef(new Map<string, number>());
  // Bumped by every open; an import only navigates if its row was the last
  // thing opened.
  const latestOpen = useRef(0);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(
    () => () => {
      activeRef.current = false;
    },
    []
  );

  const open = async (suggestion: SearchSuggestion, term: string) => {
    if (suggestion.kind !== "remote") {
      // Always goes through, even mid-import (which it supersedes): a slow
      // import mustn't leave every other result dead.
      latestOpen.current += 1;
      setOpeningId(null);
      onCommit(term);
      navigate(suggestion.href);
      return;
    }
    // A different row supersedes an earlier import. Re-opening a row that's
    // still importing (a double click, or back to it after trying another)
    // makes it the latest again without starting a second import.
    const { id } = suggestion;
    const alreadyImporting = importing.current.has(id);
    importing.current.set(id, ++latestOpen.current);
    setOpeningId(id);
    setOpenError(null);
    if (alreadyImporting) return;

    const isLatest = () => importing.current.get(id) === latestOpen.current;
    try {
      const anime = await importAnimeFromAniList(suggestion.media.id);
      queryClient.invalidateQueries({
        queryKey: animeCatalogQueryKey,
        exact: true,
      });
      // The viewer moved on while it imported (closed the search, or opened
      // something else): the title is in Issho now, but taking them there
      // would be a surprise.
      if (!activeRef.current || !isLatest()) return;
      // Only a search that actually led somewhere is worth recalling.
      onCommit(term);
      navigate(animeDetailPath(anime));
    } catch (error) {
      console.error("Error importing from AniList:", error);
      if (isLatest()) {
        setOpenError("Couldn't open that title. Try again in a moment.");
      }
    } finally {
      // A superseded import mustn't clear the newer one's spinner.
      if (isLatest()) setOpeningId(null);
      importing.current.delete(id);
    }
  };

  return { open, openingId, openError } as const;
}
