/**
 * src/utils/notifications.ts
 *
 * How a notification reads and where it leads. Pure, so the dropdown and the
 * page render the same sentence and it can be tested without a DOM.
 */
import type { Notification } from "../types/database.types";
import { ENTRY_NOUN_PHRASES } from "../constants/entryTypes";
import { NOTIFICATION_BADGE_MAX } from "../constants/notifications";
import { getEntryAnimeTitle } from "./entryDisplay";

export interface NotificationMessage {
  /** What the actor did, read after their name: "liked your review of". */
  action: string;
  /** The anime it concerns, rendered emphasised after `action`. Null for
   * friend requests, and when the entry is no longer visible to the viewer. */
  subject: string | null;
}

/** "your review of" / "your update on", or "your post" with no entry to name. */
const yourEntry = (notification: Notification): string =>
  notification.entry
    ? `your ${ENTRY_NOUN_PHRASES[notification.entry.entry_type]}`
    : "your post";

export const notificationMessage = (
  notification: Notification
): NotificationMessage => {
  const subject = notification.entry
    ? getEntryAnimeTitle(notification.entry)
    : null;

  switch (notification.type) {
    case "entry_like":
      return { action: `liked ${yourEntry(notification)}`, subject };
    case "entry_comment":
      return { action: `commented on ${yourEntry(notification)}`, subject };
    case "comment_reply":
      return {
        action: subject
          ? "replied to your comment on"
          : "replied to your comment",
        subject,
      };
    case "friend_request":
      return { action: "sent you a friend request", subject: null };
    case "friend_accepted":
      return { action: "accepted your friend request", subject: null };
  }
};

export interface NotificationExcerpt {
  text: string;
  /** The comment is marked as a spoiler, so `text` stands in for it. */
  spoiler: boolean;
}

/** The comment a comment/reply notification is about, or null. A spoiler is
 * never quoted — a notification is the last place to be spoiled. */
export const notificationExcerpt = (
  notification: Notification
): NotificationExcerpt | null => {
  const comment = notification.comment;
  if (!comment) return null;
  if (comment.is_spoiler) {
    return { text: "Comment marked as a spoiler", spoiler: true };
  }
  const text = comment.content.trim();
  return text ? { text, spoiler: false } : null;
};

/**
 * Where clicking a notification goes: the entry for anything that happened
 * on one, the viewer's Friends page for a request (Accept/Dismiss live
 * there), and the new friend's profile once a request is accepted.
 */
export const notificationHref = (
  notification: Notification,
  viewerUsername: string
): string => {
  const friendsPage = `/profile/${viewerUsername}/friends`;

  switch (notification.type) {
    case "entry_like":
    case "entry_comment":
    case "comment_reply":
      return notification.entry_id
        ? `/entry/${notification.entry_id}`
        : "/notifications";
    case "friend_request":
      return friendsPage;
    case "friend_accepted":
      return notification.actor
        ? `/profile/${notification.actor.username}`
        : friendsPage;
  }
};

/** Badge text for an unread count: null at zero, "9+" past the cap. */
export const formatUnreadBadge = (count: number | undefined): string | null => {
  if (!count) return null;
  return count > NOTIFICATION_BADGE_MAX
    ? `${NOTIFICATION_BADGE_MAX}+`
    : String(count);
};
