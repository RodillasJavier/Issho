/**
 * src/utils/notifications.test.ts
 *
 * The sentence a notification reads as, where it leads, and the badge text.
 */
import { describe, expect, it } from "vitest";
import { makeNotification } from "../test/factories";
import {
  formatUnreadBadge,
  notificationExcerpt,
  notificationHref,
  notificationMessage,
} from "./notifications";

describe("notificationMessage", () => {
  it("names the entry by its type and its anime", () => {
    expect(notificationMessage(makeNotification())).toEqual({
      action: "liked your review of",
      subject: "Frieren",
    });
  });

  it("calls a status update an update", () => {
    const notification = makeNotification({
      type: "entry_comment",
      entry: {
        id: "entry-1",
        entry_type: "status_update",
        franchise_key: null,
        anime: { id: "anime-1", name: "Blue Lock", franchise_title: null },
      },
    });

    expect(notificationMessage(notification)).toEqual({
      action: "commented on your update on",
      subject: "Blue Lock",
    });
  });

  it("uses the franchise title for a series-level entry", () => {
    const notification = makeNotification({
      entry: {
        id: "entry-1",
        entry_type: "review",
        franchise_key: 42,
        anime: {
          id: "anime-1",
          name: "Attack on Titan Season 2",
          franchise_title: "Attack on Titan",
        },
      },
    });

    expect(notificationMessage(notification).subject).toBe("Attack on Titan");
  });

  it("prefers the series' display title to the stored root title", () => {
    const notification = makeNotification({
      entry: {
        id: "entry-1",
        entry_type: "review",
        franchise_key: 167404,
        anime: {
          id: "anime-1",
          name: "MONSTERS",
          franchise_title: "MONSTERS",
        },
        franchise: { display_title: "ONE PIECE" },
      },
    });

    expect(notificationMessage(notification).subject).toBe("ONE PIECE");
  });

  it("names the entry a reply happened on", () => {
    expect(
      notificationMessage(makeNotification({ type: "comment_reply" }))
    ).toEqual({ action: "replied to your comment on", subject: "Frieren" });
  });

  it("still reads as a sentence when the entry is no longer visible", () => {
    expect(notificationMessage(makeNotification({ entry: null }))).toEqual({
      action: "liked your post",
      subject: null,
    });
    expect(
      notificationMessage(
        makeNotification({ type: "comment_reply", entry: null })
      )
    ).toEqual({ action: "replied to your comment", subject: null });
  });

  it("has no subject for friend requests", () => {
    const base = { entry: null, entry_id: null, friendship_id: "f-1" };

    expect(
      notificationMessage(makeNotification({ ...base, type: "friend_request" }))
    ).toEqual({ action: "sent you a friend request", subject: null });
    expect(
      notificationMessage(
        makeNotification({ ...base, type: "friend_accepted" })
      )
    ).toEqual({ action: "accepted your friend request", subject: null });
  });
});

describe("notificationExcerpt", () => {
  const withComment = (content: string, is_spoiler = false) =>
    makeNotification({
      type: "entry_comment",
      comment: { id: "c-1", content, is_spoiler },
    });

  it("is null without a comment", () => {
    expect(notificationExcerpt(makeNotification())).toBeNull();
  });

  it("quotes the comment, trimmed", () => {
    expect(notificationExcerpt(withComment("  great take \n"))).toEqual({
      text: "great take",
      spoiler: false,
    });
  });

  it("never quotes a spoiler", () => {
    const excerpt = notificationExcerpt(withComment("he dies", true));

    expect(excerpt?.spoiler).toBe(true);
    expect(excerpt?.text).not.toContain("he dies");
  });

  it("is null for a blank comment", () => {
    expect(notificationExcerpt(withComment("   "))).toBeNull();
  });
});

describe("notificationHref", () => {
  it.each(["entry_like", "entry_comment", "comment_reply"] as const)(
    "sends %s to the entry",
    (type) => {
      expect(notificationHref(makeNotification({ type }), "javi")).toBe(
        "/entry/entry-1"
      );
    }
  );

  it("sends a friend request to the viewer's own Friends page", () => {
    const notification = makeNotification({
      type: "friend_request",
      entry_id: null,
    });

    expect(notificationHref(notification, "javi")).toBe(
      "/profile/javi/friends"
    );
  });

  it("sends an accepted request to the new friend's profile", () => {
    const notification = makeNotification({
      type: "friend_accepted",
      entry_id: null,
    });

    expect(notificationHref(notification, "javi")).toBe("/profile/mika");
  });
});

describe("formatUnreadBadge", () => {
  it.each([
    [undefined, null],
    [0, null],
    [1, "1"],
    [9, "9"],
    [10, "9+"],
    [250, "9+"],
  ])("formats %s as %s", (count, expected) => {
    expect(formatUnreadBadge(count)).toBe(expected);
  });
});
