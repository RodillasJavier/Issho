/**
 * src/components/SearchPill.tsx
 *
 * The search box (anime or manga, by site), in every place it appears: the navbar (collapsed to
 * an icon until the bar is hovered), the mobile search sheet, and the /search
 * page's own box on phones. A search field with a Browse segment built into
 * its right end, so the catalog is one click from anywhere without a
 * separate nav item. The icon turns into a spinner while results are in
 * flight.
 */
import type { InputHTMLAttributes, KeyboardEvent, Ref } from "react";
import { Link } from "react-router";
import { LayoutGridIcon, Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import { SEARCH_SHORTCUT_LABEL } from "../constants/search";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { cn, focusRing, radius } from "../styles/tokens";

// #region Types
/**
 * - `collapsed`: navbar at rest — just the icon; grows (Browse included) when
 *   the navbar is hovered, from `lg` up. Narrower bars have no room for that,
 *   so there it opens on focus only.
 * - `focused`: the viewer is in the box — widest, rose ring.
 * - `page`: on /search, not focused — rose tint, query and Browse showing.
 * - `sheet`: full-width, for the mobile sheet and /search on phones.
 */
export type SearchPillTone = "collapsed" | "focused" | "page" | "sheet";

interface SearchPillProps {
  tone: SearchPillTone;
  value: string;
  onValueChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: Ref<HTMLInputElement>;
  inputId?: string;
  loading: boolean;
  /** Highlight Browse: on /search with nothing typed. */
  browseActive?: boolean;
  autoFocus?: boolean;
  /** Combobox wiring (role, aria-expanded, aria-activedescendant…). */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  className?: string;
}
// #endregion Types

const BOX_TONES: Record<SearchPillTone, string> = {
  collapsed: cn(
    "h-10 w-10 border-transparent text-content-muted",
    "group-hover/nav:border-line group-hover/nav:bg-white/3 group-hover/nav:text-zinc-300",
    "lg:group-hover/nav:w-52 xl:group-hover/nav:w-62.5"
  ),
  focused: "h-10 w-56 border-accent-line bg-field text-accent-line lg:w-92.5",
  page: "h-10 w-56 border-accent-line/45 bg-accent/6 text-accent-line lg:w-80",
  sheet: "h-11 w-full border-accent-line bg-field text-accent-line",
};

export const SearchPill = ({
  tone,
  value,
  onValueChange,
  onKeyDown,
  inputRef,
  inputId,
  loading,
  browseActive = false,
  autoFocus,
  inputProps,
  className,
}: SearchPillProps) => {
  const isSheet = tone === "sheet";
  const { noun } = MEDIA_COPY[useMediaMode().mode];

  return (
    <div
      className={cn(
        "flex shrink-0 items-center overflow-hidden border transition-[width,background-color,border-color,color] duration-300 ease-out motion-reduce:transition-none",
        radius.pill,
        BOX_TONES[tone],
        className
      )}
    >
      <label
        title={`Search ${noun} (${SEARCH_SHORTCUT_LABEL})`}
        className={cn(
          "flex h-full min-w-0 flex-1 cursor-text items-center gap-2 pr-2",
          isSheet ? "pl-3.5" : "pl-2.75"
        )}
      >
        {loading ? (
          <Loader2Icon aria-hidden className="size-4 shrink-0 animate-spin" />
        ) : (
          <SearchIcon aria-hidden className="size-4 shrink-0" />
        )}
        <input
          {...inputProps}
          ref={inputRef}
          id={inputId}
          type="search"
          aria-label={`Search ${noun}`}
          placeholder={`Search ${noun}`}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={onKeyDown}
          className={cn(
            "min-w-0 flex-1 bg-transparent font-medium text-content outline-none",
            "placeholder:text-content-subtle [&::-webkit-search-cancel-button]:hidden",
            // 16px on phones keeps iOS from zooming into the field.
            isSheet ? "text-base" : "text-sm"
          )}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={(event) => {
              onValueChange("");
              // Keep typing where you were rather than on the clear button.
              event.currentTarget
                .closest("label")
                ?.querySelector("input")
                ?.focus();
            }}
            className={cn(
              "flex size-5 shrink-0 cursor-pointer items-center justify-center text-content-subtle transition-colors hover:text-zinc-200",
              radius.pill,
              focusRing
            )}
          >
            <XIcon aria-hidden className="size-3.5" />
          </button>
        )}
      </label>

      <Link
        to="/search"
        aria-current={browseActive ? "page" : undefined}
        className={cn(
          "flex h-7.5 shrink-0 items-center overflow-hidden rounded-r-full text-sm font-medium whitespace-nowrap",
          "transition-[max-width,opacity,background-color,color,margin] duration-300 ease-out",
          focusRing,
          tone === "collapsed"
            ? "max-w-0 opacity-0 lg:group-hover/nav:mr-1 lg:group-hover/nav:max-w-28 lg:group-hover/nav:opacity-100 focus-visible:mr-1 focus-visible:max-w-28 focus-visible:opacity-100"
            : "mr-1 max-w-28 opacity-100",
          browseActive
            ? "bg-accent/10 text-accent-text-hover"
            : "text-zinc-200 hover:bg-accent/10 hover:text-accent-text-hover"
        )}
      >
        <span className="flex h-full items-center gap-1.5 border-l border-line px-2.5">
          <LayoutGridIcon aria-hidden className="size-3.5" />
          Browse
        </span>
      </Link>
    </div>
  );
};
