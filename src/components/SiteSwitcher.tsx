/**
 * src/components/SiteSwitcher.tsx
 *
 * The navbar wordmark, which is also the switch between Issho's two sites:
 * it reads `Issho.anime` or `Issho.manga` and opens a menu to flip. Home is
 * the Feed pill's job, so the wordmark no longer links there.
 */
import { useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import {
  MEDIA_MODE_OPTIONS,
  isMediumSpecificPath,
} from "../constants/mediaMode";
import { useDismissableMenu } from "../hooks/useDismissableMenu";
import { useMediaMode } from "../hooks/useMediaMode";
import { cn, focusRing, radius, surface, text } from "../styles/tokens";
import type { MediaType } from "../types/database.types";

export const SiteSwitcher = () => {
  const { mode, setMode } = useMediaMode();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { open, setOpen, containerRef } =
    useDismissableMenu<HTMLDivElement>(triggerRef);

  const pick = (next: MediaType) => {
    setOpen(false);
    if (next === mode) return;
    setMode(next);
    // A title's own page belongs to the site being left; staying on it would
    // show (say) an anime under the manga wordmark.
    if (isMediumSpecificPath(pathname)) navigate("/");
  };

  return (
    // Shrinks (and clips) in the phone bar's flex row; from md the grid has to
    // give it its full width, or the centred nav pill slides over it.
    <div
      ref={containerRef}
      className="relative min-w-0 justify-self-start md:min-w-max"
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Issho ${mode}. Switch site`}
        className={cn(
          "flex max-w-full cursor-pointer items-center gap-1 rounded pl-2 font-mono text-base font-semibold",
          "text-content transition sm:pl-2.5 sm:text-lg",
          focusRing
        )}
      >
        {/* Clips rather than spilling over the buttons beside it, should a
            very narrow screen leave it short of room. */}
        <span className="truncate">
          Issho<span className="text-accent-line">.{mode}</span>
        </span>
        {/* The md bar is the tightest (five destinations and an open search
            box), so the chevron is what gives way there, not the site name. */}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "h-3 w-3 shrink-0 transition-transform duration-200 md:max-lg:hidden",
            open ? "rotate-180 text-content-muted" : "text-content-subtle"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Switch site"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={{ transformOrigin: "top left" }}
            className={cn(
              surface.floatingPanel,
              "absolute top-13 left-0 w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5"
            )}
          >
            <p className={cn(text.eyebrow, "px-3 pt-2 pb-1.5")}>Switch site</p>
            {MEDIA_MODE_OPTIONS.map((option) => {
              const current = option.value === mode;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={current}
                  onClick={() => pick(option.value)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left transition-colors",
                    "hover:bg-line-subtle",
                    radius.inset,
                    focusRing
                  )}
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-sm font-semibold text-content">
                      Issho
                      <span className="text-accent-line">.{option.value}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-content-muted">
                      {option.tagline}
                    </span>
                  </span>
                  {current && (
                    <CheckIcon
                      aria-hidden
                      className="h-4 w-4 shrink-0 text-accent-line"
                    />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
