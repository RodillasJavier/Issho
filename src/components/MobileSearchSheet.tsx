/**
 * src/components/MobileSearchSheet.tsx
 *
 * Phone-sized counterpart of the navbar search: a full-screen sheet opened
 * from the navbar's search button. Same panel as the desktop dropdown (Browse
 * chips, recents and friends' buzz when empty; In Issho / From AniList rows
 * once typing), with thumb-sized Add buttons and a sticky "See all results"
 * bar. The Navbar closes it on any navigation.
 */
import { useEffect, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { ArrowRightIcon } from "lucide-react";
import { SearchPill } from "./SearchPill";
import { SearchSuggestions } from "./SearchSuggestions";
import { useSearchCombobox } from "../hooks/useSearchCombobox";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { cn, focusRing } from "../styles/tokens";
import { isComposingKey } from "../utils/keyboard";

const LISTBOX_ID = "mobile-search-listbox";

export const MobileSearchSheet = ({ onClose }: { onClose: () => void }) => {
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
  } = useSearchCombobox(true);
  useBodyScrollLock();

  // A modal in fact, not just in name: the app behind the sheet (it's
  // portaled outside #root) can't take focus or be reached by AT meanwhile.
  // On close, focus goes back to whatever opened the sheet (the navbar's
  // search button), not to <body>. Read during the first render: by the time
  // an effect runs, the box's autoFocus has already taken focus.
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    const app = document.getElementById("root");
    app?.setAttribute("inert", "");
    return () => {
      app?.removeAttribute("inert");
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [opener]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !isComposingKey(event)) {
      event.preventDefault();
      submit();
    }
  };

  const trimmed = model.search.trimmedQuery;
  const { noun } = MEDIA_COPY[useMediaMode().mode];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Search ${noun}`}
      // Esc closes from anywhere in the sheet — a row's Add, Cancel, a chip.
      onKeyDown={(event) => {
        if (event.key === "Escape" && !isComposingKey(event)) onClose();
      }}
      // Not md:hidden: a phone turned sideways can cross md with the sheet
      // open, and hiding it then would leave an invisible modal holding the
      // (inert, scroll-locked) app hostage.
      className="fixed inset-0 z-50 flex flex-col bg-surface-sunken text-content"
    >
      <div className="flex items-center gap-2.5 border-b border-line-subtle py-3 pr-3 pl-4">
        <SearchPill
          tone="sheet"
          className="min-w-0 flex-1"
          value={query}
          onValueChange={changeQuery}
          onKeyDown={handleKeyDown}
          loading={model.loading}
          autoFocus
          inputProps={{
            role: "combobox",
            "aria-expanded": true,
            "aria-controls": LISTBOX_ID,
            "aria-autocomplete": "list",
          }}
        />
        <button
          type="button"
          onClick={onClose}
          className={cn(
            "cursor-pointer rounded-md px-1 py-3 text-base font-medium text-accent-text-hover",
            focusRing
          )}
        >
          Cancel
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-1 pb-4">
        <SearchSuggestions
          model={model}
          query={query}
          variant="sheet"
          listboxId={LISTBOX_ID}
          activeIndex={highlighted}
          onActiveIndexChange={setActiveIndex}
          onOpen={openSuggestion}
          onPickRecent={changeQuery}
          openingId={openingId}
          openError={openError}
        />
      </div>

      {model.seeAll && (
        <Link
          to={model.seeAll.href}
          onClick={() => model.remember(trimmed)}
          className={cn(
            "mx-3 mb-6 flex h-13 shrink-0 items-center justify-between gap-3 rounded-2xl bg-accent px-4.5 text-base font-semibold text-white",
            focusRing
          )}
        >
          <span className="truncate">See all results for “{trimmed}”</span>
          <ArrowRightIcon aria-hidden className="size-4.5 shrink-0" />
        </Link>
      )}
    </div>,
    document.body
  );
};
