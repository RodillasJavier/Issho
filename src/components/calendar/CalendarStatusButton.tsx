/**
 * src/components/calendar/CalendarStatusButton.tsx
 *
 * Shows and sets the viewer's status for one calendar title. Takes the
 * already-matched row and entry rather than looking them up, since a page
 * holds dozens of these. As in search, a title Issho doesn't have is imported
 * as part of adding it, and adds and changes post to the feed.
 */
import { ChevronDown, Loader2Icon } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useDismissableMenu } from "../../hooks/useDismissableMenu";
import { useListStatusMutations } from "../../hooks/useListStatusMutations";
import { StatusPickerDropdown } from "../StatusPickerDropdown";
import { Skeleton } from "../ui/Skeleton";
import { titleStatusWrites } from "../../api/watchlist";
import { STATUS_COLORS, statusLabel } from "../../constants/animeStatus";
import { LIST_STATUS_BUTTON_BASE_CLASSNAME } from "../../constants/listEntry";
import { cn } from "../../styles/tokens";
import type { CalendarMatches } from "../../hooks/useCalendarMatches";

interface CalendarStatusButtonProps {
  anilistId: number;
  title: string;
  matches: CalendarMatches;
  /** Which side of the button the picker opens on. */
  menuSide: "above" | "below";
}

export const CalendarStatusButton = ({
  anilistId,
  title,
  matches,
  menuSide,
}: CalendarStatusButtonProps) => {
  const { user } = useAuth();
  const { open, setOpen, containerRef } = useDismissableMenu<HTMLDivElement>();
  const anime = matches.animeOf(anilistId);
  const entry = matches.entryOf(anilistId);

  const { handleStatusSelect, isMutating, failed } = useListStatusMutations({
    entry,
    ...titleStatusWrites({ anime, anilistId, userId: user?.id }),
  });

  // Without the list there's no telling "not on it" from "not known yet". The
  // page says so when loading it failed.
  if (matches.failed) return null;
  if (!matches.isLoaded) return <Skeleton className="h-9 w-full" />;

  const label = entry ? statusLabel(entry.status, "anime") : "+ Add";

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={isMutating}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={
          entry
            ? `${title}: ${label}. Change status`
            : `Add ${title} to your list`
        }
        className={cn(
          LIST_STATUS_BUTTON_BASE_CLASSNAME,
          "cursor-pointer whitespace-nowrap disabled:cursor-default disabled:opacity-70",
          entry
            ? STATUS_COLORS[entry.status]
            : "border border-line bg-surface-sunken text-zinc-300 hover:border-line-strong hover:text-content"
        )}
      >
        {isMutating ? (
          <>
            <Loader2Icon aria-hidden className="size-3.5 animate-spin" />
            Saving
          </>
        ) : (
          <>
            {label}
            {entry && <ChevronDown aria-hidden className="size-3.5" />}
          </>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "absolute right-0 z-30 w-full min-w-40 rounded border border-neutral-800 bg-neutral-900 shadow-lg",
            menuSide === "above" ? "bottom-full mb-2" : "top-full mt-2"
          )}
        >
          <StatusPickerDropdown
            currentStatus={entry?.status}
            media="anime"
            onSelect={(status) => {
              setOpen(false);
              handleStatusSelect(status);
            }}
            isMutating={isMutating}
          />
        </div>
      )}

      {failed && !isMutating && (
        <p role="alert" className="mt-1 text-center text-xs text-danger">
          Couldn't save. Try again.
        </p>
      )}
    </div>
  );
};
