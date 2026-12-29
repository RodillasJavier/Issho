/**
 * src/services/supabase/notifications.ts
 *
 * Reads the viewer's notifications and marks them read. There is no insert
 * here and never should be: rows are written by database triggers on
 * `votes`, `comments` and `friendships`, and no client role holds INSERT on
 * the table.
 *
 * RLS returns only the caller's own rows, so nothing below filters on
 * recipient — and the caches are keyed on the viewer for the same reason
 * `entriesQueryKey` is: a bare key would serve the previous user's
 * notifications after a sign-out/sign-in.
 */
import type { QueryClient } from "@tanstack/react-query";
import supabase from "../../supabase-client";
import type { Notification } from "../../types/database.types";
import { NOTIFICATION_FETCH_LIMIT } from "../../constants/notifications";
import { fetchFranchisesByKey } from "./franchises";

/** Prefix of every notification key, for invalidating both caches at once. */
export const notificationsKeyRoot = ["notifications"] as const;

export const notificationsQueryKey = (userId: string | undefined) =>
  [...notificationsKeyRoot, "list", userId] as const;

export const unreadNotificationCountQueryKey = (userId: string | undefined) =>
  [...notificationsKeyRoot, "unread", userId] as const;

// The embeds go through the embedded tables' own RLS. `entry` and `comment`
// come back null when the viewer can't see them any more; `actor` is always
// readable, since profiles are public.
const NOTIFICATION_COLUMNS = `
  id, created_at, read_at, recipient_id, actor_id, type,
  entry_id, vote_id, comment_id, friendship_id,
  actor:profiles!notifications_actor_id_fkey(id, username, avatar_url),
  entry:entries(id, entry_type, franchise_key, anime:anime(id, name, franchise_title)),
  comment:comments(id, content, is_spoiler)
`;

/** The viewer's most recent notifications, newest first. */
export const fetchNotifications = async (): Promise<Notification[]> => {
  const { data, error } = await supabase
    .from("notifications")
    .select(NOTIFICATION_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_FETCH_LIMIT);

  if (error) throw new Error(error.message);
  // supabase-js can't type a multi-line select string with nested embeds.
  const notifications = (data ?? []) as unknown as Notification[];

  // `franchises` is a view with no foreign key to embed through, so series
  // entries get theirs from a second read.
  const franchiseByKey = await fetchFranchisesByKey(
    notifications.flatMap(({ entry }) => (entry ? [entry] : []))
  );
  return notifications.map((notification) => {
    const key = notification.entry?.franchise_key;
    return notification.entry && key != null
      ? {
          ...notification,
          entry: { ...notification.entry, franchise: franchiseByKey.get(key) },
        }
      : notification;
  });
};

/** How many of the viewer's notifications are unread. Counted server-side,
 * so it stays right past the list's fetch limit. */
export const fetchUnreadNotificationCount = async (): Promise<number> => {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  if (error) throw new Error(error.message);
  return count ?? 0;
};

/** Mark one notification read, or — with no `id` — every unread one. RLS
 * scopes the blanket form to the caller's own rows. */
export const markNotificationsRead = async (id?: string): Promise<void> => {
  const unread = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  const { error } = await (id === undefined ? unread : unread.eq("id", id));

  if (error) throw new Error(error.message);
};

/**
 * Patch both notification caches after marking one (or, with no `id`, every)
 * notification read — the only place that knows how, so the dropdown, the
 * page and the badge can't disagree.
 */
export const applyReadToNotificationsCache = (
  queryClient: QueryClient,
  userId: string | undefined,
  id?: string
) => {
  const readAt = new Date().toISOString();
  const isTarget = (n: Notification) =>
    !n.read_at && (id === undefined || n.id === id);
  const list = queryClient.getQueryData<Notification[]>(
    notificationsQueryKey(userId)
  );
  // Marking one that is already read (or not in the list) changes no count.
  const newlyRead = list?.filter(isTarget).length ?? 0;

  queryClient.setQueryData<Notification[]>(
    notificationsQueryKey(userId),
    list?.map((n) => (isTarget(n) ? { ...n, read_at: readAt } : n))
  );
  queryClient.setQueryData<number>(
    unreadNotificationCountQueryKey(userId),
    (current) => {
      if (id === undefined) return 0;
      if (current === undefined) return current;
      return Math.max(0, current - newlyRead);
    }
  );
};

/**
 * Refetch the viewer's notifications after something that deletes rows out
 * from under them: a friend request's notification goes when the request is
 * accepted or dismissed, and an accepted one goes with the friendship.
 */
export const invalidateNotifications = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: notificationsKeyRoot });
