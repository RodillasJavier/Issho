/**
 * src/hooks/useNotifications.ts
 *
 * The viewer's notifications: the unread count behind the navbar badge, the
 * list behind the dropdown and /notifications, and the mark-read mutations.
 * Polled rather than pushed — the app has no realtime channel.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import {
  applyReadToNotificationsCache,
  fetchNotifications,
  fetchUnreadNotificationCount,
  invalidateNotifications,
  markNotificationsRead,
  notificationsKeyRoot,
  notificationsQueryKey,
  unreadNotificationCountQueryKey,
} from "../services/supabase/notifications";
import { NOTIFICATION_POLL_MS } from "../constants/notifications";
import type { Notification } from "../types/database.types";

/** Unread count for the signed-in viewer; idle (undefined) when signed out. */
export function useUnreadNotificationCount() {
  const { user } = useAuth();

  return useQuery({
    queryKey: unreadNotificationCountQueryKey(user?.id),
    queryFn: fetchUnreadNotificationCount,
    enabled: !!user,
    refetchInterval: NOTIFICATION_POLL_MS,
  });
}

/**
 * The notification list. `enabled` lets the dropdown hold off fetching until
 * it is opened; while a consumer is mounted and enabled the list polls too,
 * so an open dropdown doesn't sit stale next to a badge that just changed.
 */
export function useNotifications({ enabled = true } = {}) {
  const { user } = useAuth();

  return useQuery({
    queryKey: notificationsQueryKey(user?.id),
    queryFn: fetchNotifications,
    enabled: !!user && enabled,
    refetchInterval: NOTIFICATION_POLL_MS,
  });
}

/**
 * Mark one notification, or all of them, read. Both patch the caches up
 * front — the dot and the badge should clear on the click, not a round-trip
 * later — and re-sync from the server once the write settles.
 */
export function useMarkNotificationsRead() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { mutate, isPending, variables } = useMutation({
    mutationFn: markNotificationsRead,
    onMutate: async (id: string | undefined) => {
      // A count or list fetch already in flight predates this write; landing
      // after the patch, it would put the badge and the dots straight back.
      await queryClient.cancelQueries({ queryKey: notificationsKeyRoot });
      applyReadToNotificationsCache(queryClient, user?.id, id);
    },
    // On success too: the cancel above may have stopped a first fetch that
    // had nothing to fall back on, and only a refetch brings it back.
    onSettled: () => invalidateNotifications(queryClient),
  });

  return {
    /** No-op for one that is already read, so a click costs no write. */
    markRead: (notification: Notification) => {
      if (!notification.read_at) mutate(notification.id);
    },
    markAllRead: () => mutate(undefined),
    isMarkingAllRead: isPending && variables === undefined,
  };
}
