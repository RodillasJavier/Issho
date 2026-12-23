/**
 * src/hooks/useOpenSuggestion.ts
 *
 * What "opening" a search suggestion does, shared by click and ↵ in both the
 * desktop dropdown and the mobile sheet. Local rows and "See all" are plain
 * navigations; an AniList row has no page until it's imported, which
 * `useOpenAniListTitle` handles. The committed term goes into recent searches.
 */
import { useNavigate } from "react-router";
import { useOpenAniListTitle } from "./useOpenAniListTitle";
import {
  remoteSuggestionId,
  type SearchSuggestion,
} from "../utils/searchSuggestions";

/**
 * @param onCommit records the searched term (recent searches)
 * @param active whether the surface the rows live in is still open
 */
export function useOpenSuggestion(
  onCommit: (term: string) => void,
  active: boolean
) {
  const navigate = useNavigate();
  const remote = useOpenAniListTitle(active);

  const open = async (suggestion: SearchSuggestion, term: string) => {
    if (suggestion.kind === "remote") {
      // Only a search that actually led somewhere is worth recalling.
      await remote.open(suggestion.media.id, () => onCommit(term));
      return;
    }
    // Always goes through, even mid-import (which it supersedes): a slow
    // import mustn't leave every other result dead.
    remote.supersede();
    onCommit(term);
    navigate(suggestion.href);
  };

  return {
    open,
    openingId:
      remote.openingId === null ? null : remoteSuggestionId(remote.openingId),
    openError: remote.openError,
  } as const;
}
