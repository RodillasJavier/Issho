/**
 * src/constants/notifications.ts
 *
 * Tunables for notifications. The per-type sentence is built in
 * `src/utils/notifications.ts`.
 */
/** Most recent notifications fetched; older ones are never shown. Nothing is
 * deleted on a schedule, so this is the only bound on the list. */
export const NOTIFICATION_FETCH_LIMIT = 100;

/** Rows per page on /notifications. */
export const NOTIFICATIONS_PER_PAGE = 20;

/** Rows in the navbar dropdown before "See all notifications". */
export const NOTIFICATION_DROPDOWN_LIMIT = 6;

/** How often the unread count (and an open list) is re-fetched. There is no
 * realtime channel — see the `[realtime]` note in supabase/config.toml. */
export const NOTIFICATION_POLL_MS = 60_000;

/** Past this the badge reads "9+". */
export const NOTIFICATION_BADGE_MAX = 9;
