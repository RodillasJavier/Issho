/**
 * src/components/WatchStatusBadge.tsx
 *
 * Small pill for a user's list status, used in the detail-page heroes and
 * the entry page. `md` is the entry page's larger, inline-with-text size.
 * `media` picks the wording: "Watching" on an anime, "Reading" on a manga.
 */
import { STATUS_BADGE_STYLES, statusLabel } from "../constants/animeStatus";
import { cn } from "../styles/tokens";
import type { AnimeStatus, MediaType } from "../types/database.types";

const SIZE_CLASSNAMES = {
  sm: "px-2 py-1 text-[10px]",
  md: "px-2.5 py-1 text-xs",
} as const;

export const WatchStatusBadge = ({
  status,
  media,
  size = "sm",
}: {
  status: AnimeStatus;
  media: MediaType;
  size?: keyof typeof SIZE_CLASSNAMES;
}) => {
  const { className, icon: Icon } = STATUS_BADGE_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border font-semibold",
        SIZE_CLASSNAMES[size],
        className
      )}
    >
      <Icon aria-hidden className="size-3" />
      {statusLabel(status, media)}
    </span>
  );
};
