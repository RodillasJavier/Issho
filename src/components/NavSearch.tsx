/**
 * src/components/NavSearch.tsx
 *
 * The desktop navbar's search, sitting where the "Anime" item used to. At
 * rest it's just an icon; hovering the navbar grows it into a box with a
 * Browse segment; focusing it widens it further and opens a dropdown of
 * suggestions over a page scrim. (The other nav labels fold away meanwhile —
 * pure CSS in the Navbar, keyed on focus inside its `data-nav-search` slot.)
 *
 * On /search itself there's no dropdown: the box *is* that page's search
 * field, bound to `?q=` (the page renders the results), so it stays rose-
 * tinted and shows the query while you're there.
 */
import {
  useEffect,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import { useIsFetching } from "@tanstack/react-query";
import { SearchPill } from "./SearchPill";
import { SearchSuggestions } from "./SearchSuggestions";
import { useSearchCombobox } from "../hooks/useSearchCombobox";
import { useSearchPageBox } from "../hooks/useSearchPageBox";
import { useNavigationKey } from "../hooks/useNavigationKey";
import { useMediaMode } from "../hooks/useMediaMode";
import { anilistSearchQueryKey } from "../api/animeSearch";
import { animeCatalogQueryKey } from "../services/supabase/anime";
import { suggestionDomId } from "../utils/searchSuggestions";
import { isComposingKey } from "../utils/keyboard";

// #region Types
interface NavSearchProps {
  /** Lets the Navbar's ⌘K / "/" shortcut focus this box. */
  inputRef: React.RefObject<HTMLInputElement | null>;
}

const LISTBOX_ID = "nav-search-listbox";
// #endregion Types

export const NavSearch = (props: NavSearchProps) => {
  const { pathname } = useLocation();
  return pathname === "/search" ? (
    <SearchPageNavSearch {...props} />
  ) : (
    <DropdownNavSearch {...props} />
  );
};

// #region Focus tracking
/**
 * Focus-within as state: true while focus is anywhere in the wrapper, so
 * moving from the box to Browse or a dropdown chip doesn't count as leaving.
 */
function useFocusWithin() {
  const [active, setActive] = useState(false);
  const wrapperProps = {
    onFocus: () => setActive(true),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setActive(false);
      }
    },
  };
  return { active, wrapperProps } as const;
}
// #endregion Focus tracking

// #region Dropdown mode
const DropdownNavSearch = ({ inputRef }: NavSearchProps) => {
  const navigationKey = useNavigationKey();
  const { active, wrapperProps } = useFocusWithin();
  const {
    query,
    changeQuery,
    model,
    highlighted,
    setActiveIndex,
    openSuggestion,
    openingId,
    openError,
    submit,
  } = useSearchCombobox(active);

  // Going somewhere (a result, Back, a link elsewhere) ends the search; the
  // page rewriting its own query string doesn't (see useNavigationKey).
  const [seenNavigationKey, setSeenNavigationKey] = useState(navigationKey);
  if (navigationKey !== seenNavigationKey) {
    setSeenNavigationKey(navigationKey);
    changeQuery("");
  }
  useEffect(() => {
    inputRef.current?.blur();
  }, [navigationKey, inputRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(event)) return;
    const { options } = model;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex(Math.min(highlighted + 1, options.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex(Math.max(highlighted - 1, -1));
        break;
      case "Enter": {
        event.preventDefault();
        const suggestion = options[highlighted];
        if (suggestion) openSuggestion(suggestion);
        else submit();
        break;
      }
    }
  };

  const activeOption = model.options[highlighted];

  return (
    <div
      {...wrapperProps}
      onKeyDown={(event) => {
        // Escape closes from anywhere inside — the box, a chip, Browse.
        if (event.key === "Escape" && !isComposingKey(event)) {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }}
      className="relative"
    >
      <SearchPill
        tone={active ? "focused" : "collapsed"}
        value={query}
        onValueChange={changeQuery}
        onKeyDown={handleKeyDown}
        inputRef={inputRef}
        loading={active && model.loading}
        inputProps={{
          role: "combobox",
          "aria-expanded": active,
          "aria-controls": LISTBOX_ID,
          "aria-autocomplete": "list",
          "aria-activedescendant": activeOption
            ? suggestionDomId(LISTBOX_ID, activeOption)
            : undefined,
        }}
      />

      {active && (
        <>
          {createPortal(
            // Below the navbar (z-40), above the page. Clicking it blurs the
            // box, which is what closes the dropdown. A plain dim, no
            // backdrop-filter: a full-viewport blur is re-rendered every frame
            // anything underneath moves (the feed's carousel), which is what
            // made the open dropdown stutter.
            <div aria-hidden className="fixed inset-0 z-30 bg-black/60" />,
            document.body
          )}
          <div
            // Keep focus in the box while clicking rows, headers and chips;
            // clicks still land.
            onMouseDown={(event) => event.preventDefault()}
            // Opaque, so no backdrop blur (unlike surface.floatingPanel) —
            // there's nothing to see through it, only cost.
            className="absolute top-full left-1/2 mt-3 w-150 max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-hidden rounded-3xl border border-line bg-surface text-sm shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
          >
            <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto">
              <SearchSuggestions
                model={model}
                query={query}
                variant="dropdown"
                listboxId={LISTBOX_ID}
                activeIndex={highlighted}
                onActiveIndexChange={setActiveIndex}
                onOpen={openSuggestion}
                onPickRecent={changeQuery}
                openingId={openingId}
                openError={openError}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};
// #endregion Dropdown mode

// #region /search mode
const SearchPageNavSearch = ({ inputRef }: NavSearchProps) => {
  const { query, setQuery, settledQuery, handleKeyDown, browseActive } =
    useSearchPageBox();
  const { mode } = useMediaMode();
  const { active, wrapperProps } = useFocusWithin();
  // Only this term's AniList request — not an older one still waiting out a
  // rate-limit retry.
  const fetching =
    useIsFetching({
      queryKey: anilistSearchQueryKey(settledQuery.trim(), mode),
      exact: true,
    }) + useIsFetching({ queryKey: animeCatalogQueryKey, exact: true });

  return (
    <div {...wrapperProps}>
      <SearchPill
        tone={active ? "focused" : "page"}
        value={query}
        onValueChange={setQuery}
        onKeyDown={handleKeyDown}
        inputRef={inputRef}
        loading={!browseActive && fetching > 0}
        browseActive={browseActive}
        inputProps={{ "aria-controls": "search-results" }}
      />
    </div>
  );
};
// #endregion /search mode
