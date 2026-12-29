/**
 * src/components/SearchPill.tsx
 *
 * The search box (anime or manga, by site), in every place it appears: the
 * navbar (collapsed to an icon until the bar is hovered), the mobile search
 * sheet, and the /search page's own box on phones. The icon turns into a
 * spinner while results are in flight.
 */
import type { InputHTMLAttributes, KeyboardEvent, Ref } from "react";
import { Loader2Icon, SearchIcon, XIcon } from "lucide-react";
import { SEARCH_SHORTCUT_LABEL } from "../constants/search";
import { useMediaMode } from "../hooks/useMediaMode";
import { MEDIA_COPY } from "../constants/mediaCopy";
import { cn, focusRing, radius } from "../styles/tokens";

// #region Types
/**
 * - `collapsed`: navbar at rest — just the icon; grows into a box when the
 *   navbar is hovered, from `lg` up. Narrower bars have no room for that,
 *   so there it opens on focus only.
 * - `focused`: the viewer is in the box — widest, rose ring.
 * - `results`: on /search with a query, not focused — rose tint, query showing.
 * - `sheet`: full-width, for the mobile sheet and /search on phones.
 */
export type SearchPillTone = "collapsed" | "focused" | "results" | "sheet";

interface SearchPillProps {
  tone: SearchPillTone;
  value: string;
  onValueChange: (value: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: Ref<HTMLInputElement>;
  inputId?: string;
  loading: boolean;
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
    "lg:group-hover/nav:w-52"
  ),
  focused: "h-10 w-56 border-accent-line bg-field text-accent-line lg:w-92.5",
  results:
    "h-10 w-56 border-accent-line/45 bg-accent/6 text-accent-line lg:w-80",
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
  autoFocus,
  inputProps,
  className,
}: SearchPillProps) => {
  const isSheet = tone === "sheet";
  const { noun } = MEDIA_COPY[useMediaMode().mode];

  return (
    <label
      title={`Search ${noun} (${SEARCH_SHORTCUT_LABEL})`}
      className={cn(
        "flex shrink-0 cursor-text items-center gap-2 overflow-hidden border pr-2 transition-[width,background-color,border-color,color] duration-300 ease-out motion-reduce:transition-none",
        isSheet ? "pl-3.5" : "pl-2.75",
        radius.pill,
        BOX_TONES[tone],
        className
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
  );
};
