/**
 * src/services/supabase/notifications.test.ts
 *
 * applyReadToNotificationsCache is the one place the list and the badge are
 * patched after a mark-read, so a mistake here shows up as a badge that
 * disagrees with the rows under it.
 */
import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { Notification } from "../../types/database.types";
import { makeNotification } from "../../test/factories";
import {
  applyReadToNotificationsCache,
  notificationsQueryKey,
  unreadNotificationCountQueryKey,
} from "./notifications";

vi.mock("../../supabase-client", () => ({ default: {} }));

const USER = "user-1";

const seed = (notifications: Notification[], unread: number) => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(notificationsQueryKey(USER), notifications);
  queryClient.setQueryData(unreadNotificationCountQueryKey(USER), unread);
  return queryClient;
};

const list = (queryClient: QueryClient) =>
  queryClient.getQueryData<Notification[]>(notificationsQueryKey(USER))!;
const count = (queryClient: QueryClient) =>
  queryClient.getQueryData<number>(unreadNotificationCountQueryKey(USER));

describe("applyReadToNotificationsCache", () => {
  it("marks one notification read and takes one off the count", () => {
    const [a, b] = [makeNotification(), makeNotification()];
    const queryClient = seed([a, b], 2);

    applyReadToNotificationsCache(queryClient, USER, a.id);

    expect(list(queryClient)[0].read_at).not.toBeNull();
    expect(list(queryClient)[1].read_at).toBeNull();
    expect(count(queryClient)).toBe(1);
  });

  it("leaves the count alone when that one was already read", () => {
    const read = makeNotification({ read_at: "2026-01-02T00:00:00.000Z" });
    const queryClient = seed([read, makeNotification()], 1);

    applyReadToNotificationsCache(queryClient, USER, read.id);

    expect(count(queryClient)).toBe(1);
    expect(list(queryClient)[0].read_at).toBe("2026-01-02T00:00:00.000Z");
  });

  it("marks everything read and zeroes the count with no id", () => {
    // The count can exceed the fetched list, so it is set, not subtracted.
    const queryClient = seed([makeNotification(), makeNotification()], 140);

    applyReadToNotificationsCache(queryClient, USER);

    expect(list(queryClient).every((n) => n.read_at)).toBe(true);
    expect(count(queryClient)).toBe(0);
  });

  it("does not touch another viewer's cache", () => {
    const queryClient = seed([makeNotification()], 1);

    applyReadToNotificationsCache(queryClient, "someone-else");

    expect(list(queryClient)[0].read_at).toBeNull();
    expect(count(queryClient)).toBe(1);
  });
});
