/**
 * src/components/NotificationBell.tsx
 *
 * The navbar's bell: an unread badge, and — from `md` up — a dropdown of the
 * latest notifications. On phones the bell is a plain link to
 * /notifications instead, since a dropdown that wide has nowhere to go.
 */
import { useRef } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { BellIcon } from "lucide-react";
import { useDismissableMenu } from "../hooks/useDismissableMenu";
import {
  useMarkNotificationsRead,
  useNotifications,
  useUnreadNotificationCount,
} from "../hooks/useNotifications";
import { NOTIFICATION_DROPDOWN_LIMIT } from "../constants/notifications";
import { formatUnreadBadge } from "../utils/notifications";
import {
  NotificationList,
  NotificationListSkeleton,
  NotificationsEmpty,
} from "./NotificationList";
import {
  cn,
  control,
  focusRing,
  radius,
  surface,
  text,
} from "../styles/tokens";

interface NotificationBellProps {
  /** The signed-in viewer's username, for links to their Friends page. */
  username: string;
}

const UnreadBadge = ({ text }: { text: string }) => (
  <span
    aria-hidden
    className={cn(
      "pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center px-1",
      "bg-accent font-mono text-[10px] leading-none font-semibold text-white ring-2 ring-field",
      radius.pill
    )}
  >
    {text}
  </span>
);

export const NotificationBell = ({ username }: NotificationBellProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { open, setOpen, containerRef } =
    useDismissableMenu<HTMLDivElement>(triggerRef);

  const { data: unreadCount } = useUnreadNotificationCount();
  // Nothing is fetched until the dropdown is first opened; the badge above
  // runs off the count alone.
  const { data: notifications, isError } = useNotifications({ enabled: open });
  const { markRead, markAllRead } = useMarkNotificationsRead();

  const badge = formatUnreadBadge(unreadCount);
  const label = unreadCount
    ? `Notifications, ${unreadCount} unread`
    : "Notifications";
  const buttonBase = cn(
    "h-9 w-9 cursor-pointer items-center justify-center",
    radius.pill,
    focusRing
  );

  const latest = notifications?.slice(0, NOTIFICATION_DROPDOWN_LIMIT);

  return (
    <div ref={containerRef} className="relative flex">
      {/* Phones: straight to the page. */}
      <Link
        to="/notifications"
        aria-label={label}
        className={cn(
          buttonBase,
          "flex md:hidden",
          control.variant.secondaryTranslucent
        )}
      >
        <BellIcon aria-hidden className="h-4 w-4" />
      </Link>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        className={cn(
          buttonBase,
          "hidden border transition-colors md:flex",
          open
            ? "border-accent/45 bg-surface-sunken/65 text-accent-text-hover"
            : control.variant.secondaryTranslucent
        )}
      >
        <BellIcon aria-hidden className="h-4 w-4" />
      </button>

      {badge && <UnreadBadge text={badge} />}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={{ transformOrigin: "top right" }}
            className={cn(
              surface.floatingPanelSolid,
              // Capped to the viewport so the footer link stays reachable on
              // a short window; the rows scroll inside it.
              "absolute top-13 right-0 flex max-h-[calc(100dvh-6rem)] w-96 flex-col rounded-2xl p-1.5"
            )}
          >
            <div className="flex items-center justify-between px-2.5 pt-2 pb-2.5">
              <h2 className="text-sm font-semibold text-content">
                Notifications
              </h2>
              {!!unreadCount && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className={cn(
                    "cursor-pointer rounded text-xs font-medium text-accent-line transition-colors hover:text-accent-text-hover",
                    focusRing
                  )}
                >
                  Mark all as read
                </button>
              )}
            </div>

            <div className="scrollbar-slim min-h-0 overflow-y-auto">
              {/* A failed poll keeps the list it already had. */}
              {isError && !latest ? (
                <p role="alert" className={cn("px-2.5 py-6", text.error)}>
                  Couldn&rsquo;t load your notifications.
                </p>
              ) : !latest ? (
                <NotificationListSkeleton variant="compact" />
              ) : latest.length === 0 ? (
                <NotificationsEmpty variant="compact" />
              ) : (
                <NotificationList
                  notifications={latest}
                  viewerUsername={username}
                  variant="compact"
                  onSelect={(notification) => {
                    markRead(notification);
                    setOpen(false);
                  }}
                />
              )}
            </div>

            {!!latest?.length && (
              <Link
                to="/notifications"
                onClick={() => setOpen(false)}
                className={cn(
                  "mt-1.5 block border-t border-line p-2.5 text-center text-xs font-medium",
                  "text-accent-line transition-colors hover:text-accent-text-hover",
                  focusRing
                )}
              >
                See all notifications
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
