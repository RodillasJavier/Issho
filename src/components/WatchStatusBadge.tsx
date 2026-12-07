/**
 * src/components/WatchStatusBadge.tsx
 *
 * Small pill for a user's watch status, used in the detail-page heroes and
 * the entry page. `md` is the entry page's larger, inline-with-text size.
 */
import { STATUS_BADGE_STYLES, STATUS_LABELS } from "../constants/animeStatus";
import { cn } from "../styles/tokens";
import type { AnimeStatus } from "../types/database.types";

const SIZE_CLASSNAMES = {
  sm: "px-2 py-1 text-[10px]",
  md: "px-2.5 py-1 text-xs",
} as const;

export const WatchStatusBadge = ({
  status,
  size = "sm",
}: {
  status: AnimeStatus;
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
      {STATUS_LABELS[status]}
    </span>
  );
};
