/**
 * src/components/NotificationList.tsx
 *
 * The notification rows, their empty state and their loading placeholder —
 * shared by the navbar dropdown (`compact`) and the /notifications page
 * (`comfortable`) so the two can't drift.
 */
import { Link } from "react-router";
import {
  BellIcon,
  CornerUpLeftIcon,
  HeartIcon,
  MessageCircleIcon,
  UserCheckIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react";
import type { Notification, NotificationType } from "../types/database.types";
import {
  notificationExcerpt,
  notificationHref,
  notificationMessage,
} from "../utils/notifications";
import { formatRelativeTime } from "../utils/formatRelativeTime";
import { UserAvatar } from "./UserAvatar";
import { Skeleton } from "./ui/Skeleton";
import { cn, focusRing, radius } from "../styles/tokens";

type Variant = "compact" | "comfortable";

/** Per-variant spacing, read by the rows and by the skeleton standing in
 * for them, so the two stay the same shape. */
const VARIANT_STYLES: Record<
  Variant,
  { list: string; row: string; avatar: "sm" | "md"; avatarSkeleton: string }
> = {
  compact: {
    list: "space-y-0.5",
    row: "gap-3 p-2.5",
    avatar: "sm",
    avatarSkeleton: "h-8 w-8",
  },
  comfortable: {
    list: "divide-y divide-line-subtle",
    row: "gap-4 px-5 py-4",
    avatar: "md",
    avatarSkeleton: "h-10 w-10",
  },
};

/** The small glyph on the actor's avatar that says what kind of thing
 * happened. Only a like is tinted: it is the one that is a heart. */
const TYPE_ICONS: Record<NotificationType, LucideIcon> = {
  entry_like: HeartIcon,
  entry_comment: MessageCircleIcon,
  comment_reply: CornerUpLeftIcon,
  friend_request: UserPlusIcon,
  friend_accepted: UserCheckIcon,
};

interface NotificationItemProps {
  notification: Notification;
  /** For the Friends-page link a friend request leads to. */
  viewerUsername: string;
  variant: Variant;
  /** Called on click with the notification, before navigating. */
  onSelect: (notification: Notification) => void;
}

const NotificationItem = ({
  notification,
  viewerUsername,
  variant,
  onSelect,
}: NotificationItemProps) => {
  const styles = VARIANT_STYLES[variant];
  const unread = !notification.read_at;
  const actorName = notification.actor?.username ?? "Someone";
  const { action, subject } = notificationMessage(notification);
  const excerpt = notificationExcerpt(notification);
  const TypeIcon = TYPE_ICONS[notification.type];

  return (
    <Link
      to={notificationHref(notification, viewerUsername)}
      onClick={() => onSelect(notification)}
      className={cn(
        "flex transition-colors hover:bg-line-subtle",
        styles.row,
        variant === "compact" && radius.inset,
        unread && "bg-white/4",
        focusRing
      )}
    >
      {/* Decorative: the sentence beside it already opens with the name. */}
      <span aria-hidden className="relative shrink-0 self-start">
        <UserAvatar
          username={actorName}
          avatarUrl={notification.actor?.avatar_url ?? null}
          size={styles.avatar}
          linkToProfile={false}
        />
        <span
          className={cn(
            "absolute -right-1 -bottom-1 flex h-4.5 w-4.5 items-center justify-center border border-line bg-field",
            radius.pill,
            notification.type === "entry_like"
              ? "text-accent-line"
              : "text-content-muted"
          )}
        >
          <TypeIcon className="h-2.5 w-2.5" strokeWidth={2.5} />
        </span>
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm leading-5 text-content-muted">
          <strong className="font-semibold text-content">{actorName}</strong>{" "}
          {action}
          {subject && (
            <>
              {" "}
              <span className="text-content">{subject}</span>
            </>
          )}
        </span>

        {excerpt && (
          <span
            className={cn(
              "truncate text-xs leading-5 text-content-muted",
              excerpt.spoiler && "italic"
            )}
          >
            {excerpt.spoiler ? excerpt.text : `“${excerpt.text}”`}
          </span>
        )}

        <time
          dateTime={notification.created_at}
          className="font-mono text-xs tracking-wide text-content-muted"
        >
          {formatRelativeTime(notification.created_at)}
        </time>
      </span>

      {/* The spacer keeps read and unread rows' text the same width. */}
      {unread ? (
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent">
          <span className="sr-only">Unread</span>
        </span>
      ) : (
        <span aria-hidden className="w-2 shrink-0" />
      )}
    </Link>
  );
};

interface NotificationListProps {
  notifications: Notification[];
  viewerUsername: string;
  variant: Variant;
  onSelect: (notification: Notification) => void;
}

export const NotificationList = ({
  notifications,
  viewerUsername,
  variant,
  onSelect,
}: NotificationListProps) => (
  <ul className={VARIANT_STYLES[variant].list}>
    {notifications.map((notification) => (
      <li key={notification.id}>
        <NotificationItem
          notification={notification}
          viewerUsername={viewerUsername}
          variant={variant}
          onSelect={onSelect}
        />
      </li>
    ))}
  </ul>
);

export const NotificationsEmpty = ({ variant }: { variant: Variant }) => (
  <div
    className={cn(
      "flex flex-col items-center gap-2 px-6 text-center",
      variant === "compact" ? "py-9" : "py-16"
    )}
  >
    <span
      aria-hidden
      className={cn(
        "flex h-11 w-11 items-center justify-center border border-line bg-surface-sunken text-content-subtle",
        radius.pill
      )}
    >
      <BellIcon className="h-4.5 w-4.5" />
    </span>
    <p className="mt-1 text-sm font-semibold text-content">
      No notifications yet
    </p>
    <p className="max-w-72 text-xs leading-5 text-content-muted">
      Likes, comments and friend requests from your friends will show up here.
    </p>
  </div>
);

/** Shaped like the rows it stands in for, so the panel and page don't jump
 * when the list lands. */
export const NotificationListSkeleton = ({
  variant,
  rows = 4,
}: {
  variant: Variant;
  rows?: number;
}) => {
  const styles = VARIANT_STYLES[variant];

  return (
    <div aria-hidden className={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn("flex", styles.row)}>
          <Skeleton
            className={cn("shrink-0 rounded-full", styles.avatarSkeleton)}
          />
          <div className="flex-1 space-y-2 py-0.5">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
};
