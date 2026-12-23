/**
 * src/components/calendar/CalendarTitle.tsx
 *
 * A calendar title that opens its Issho page: a plain link when there is one,
 * else a button that imports the title first.
 */
import { Link } from "react-router";
import { Loader2Icon } from "lucide-react";
import { cn, focusRing } from "../../styles/tokens";

interface CalendarTitleProps {
  title: string;
  /** The title's Issho page, or null when it has none yet. */
  href: string | null;
  opening: boolean;
  onOpen: () => void;
  className?: string;
}

export const CalendarTitle = ({
  title,
  href,
  opening,
  onOpen,
  className,
}: CalendarTitleProps) => {
  const classes = cn(
    "rounded-sm text-left font-semibold transition-colors hover:text-accent-text-hover",
    focusRing,
    className
  );
  if (href) {
    return (
      <Link to={href} className={classes}>
        {title}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-busy={opening}
      className={cn(classes, "cursor-pointer")}
    >
      {title}
      {opening && (
        <Loader2Icon
          aria-hidden
          className="ml-2 inline size-3.5 animate-spin text-content-muted"
        />
      )}
    </button>
  );
};
