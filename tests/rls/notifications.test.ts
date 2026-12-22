/**
 * tests/rls/notifications.test.ts
 *
 * Notifications are written by triggers and read by exactly one person. Two
 * things are under test, and they fail in different ways:
 *
 *   - the triggers: who is told about what, who is deliberately not told,
 *     and that undoing the action takes the notification with it;
 *   - the boundary: nobody but the recipient reads a row, and no client can
 *     write one — a client INSERT would let anyone put "X liked your review"
 *     in front of anyone.
 *
 * Fixtures are written as service_role (`db.as` rolls back, and a trigger's
 * effects can't be read from a later call), with `user_id` spelled out.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TestDb, createTestDatabase, createUser, dropTestDatabase } from "./db";

const DB_NAME = "issho_rls_notifications";

interface NotificationRow {
  id: string;
  recipient_id: string;
  actor_id: string;
  type: string;
  entry_id: string | null;
  comment_id: string | null;
  friendship_id: string | null;
  read_at: string | null;
}

let db: TestDb;
/** Wrote the entry everything happens on. */
let author: string;
/** Accepted friends of `author` — they can see, like and comment on it. */
let friend: string;
let otherFriend: string;
/** No friendship with anyone. */
let stranger: string;
let entryId: string;

const befriend = (a: string, b: string) =>
  db.asService(
    `insert into friendships (requester_id, addressee_id, status)
     values ($1, $2, 'accepted')`,
    [a, b]
  );

const like = async (userId: string, vote = 1) => {
  const [row] = await db.asService<{ id: string }>(
    `insert into votes (entry_id, user_id, vote) values ($1, $2, $3)
     returning id`,
    [entryId, userId, vote]
  );
  return row.id;
};

const comment = async (userId: string, parentId: string | null = null) => {
  const [row] = await db.asService<{ id: string }>(
    `insert into comments (entry_id, user_id, parent_comment_id, content)
     values ($1, $2, $3, 'hello') returning id`,
    [entryId, userId, parentId]
  );
  return row.id;
};

const notificationsFor = (userId: string) =>
  db.asService<NotificationRow>(
    `select * from notifications where recipient_id = $1 order by created_at`,
    [userId]
  );

const allNotifications = () =>
  db.asService<NotificationRow>(`select * from notifications`);

beforeAll(async () => {
  const url = await createTestDatabase(DB_NAME);
  db = await TestDb.open(url);

  author = await createUser(db, "author");
  friend = await createUser(db, "friend");
  otherFriend = await createUser(db, "otherfriend");
  stranger = await createUser(db, "stranger");

  const [anime] = await db.asService<{ id: string }>(
    `insert into anime (name, description, cover_image_url)
     values ('Test Anime', '', '') returning id`
  );
  const [entry] = await db.asService<{ id: string }>(
    `insert into entries (anime_id, entry_type, user_id, content)
     values ($1, 'review', $2, 'a review') returning id`,
    [anime.id, author]
  );
  entryId = entry.id;
}, 60_000);

afterAll(async () => {
  await db?.close();
  await dropTestDatabase(DB_NAME);
});

beforeEach(async () => {
  await db.asService(`delete from votes`);
  await db.asService(`delete from comments`);
  await db.asService(`delete from friendships`);
  await db.asService(`delete from notifications`);
  // Inserted already accepted, which is not a request and notifies nobody.
  await befriend(friend, author);
  await befriend(author, otherFriend);
});

describe("likes", () => {
  it("tells the entry's author who liked it", async () => {
    await like(friend);

    const rows = await notificationsFor(author);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "entry_like",
      actor_id: friend,
      entry_id: entryId,
      read_at: null,
    });
  });

  it("says nothing about a dislike", async () => {
    await like(friend, -1);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("says nothing when you like your own entry", async () => {
    await like(author);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("withdraws the notification when a like flips to a dislike", async () => {
    const voteId = await like(friend);
    await db.asService(`update votes set vote = -1 where id = $1`, [voteId]);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("notifies when a dislike flips to a like", async () => {
    const voteId = await like(friend, -1);
    await db.asService(`update votes set vote = 1 where id = $1`, [voteId]);
    expect(await notificationsFor(author)).toHaveLength(1);
  });

  it("withdraws the notification when the like is removed", async () => {
    const voteId = await like(friend);
    await db.asService(`delete from votes where id = $1`, [voteId]);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("leaves one notification after like, un-like, like again", async () => {
    const first = await like(friend);
    await db.asService(`delete from votes where id = $1`, [first]);
    await like(friend);
    expect(await notificationsFor(author)).toHaveLength(1);
  });

  it("lets a signed-in user like even though they cannot write notifications", async () => {
    // The trigger runs as its owner. If it ran as the liker, this insert
    // would fail on the notifications table's missing INSERT privilege.
    const rows = await db.as(
      { id: friend },
      `insert into votes (entry_id, vote) values ($1, 1) returning id`,
      [entryId]
    );
    expect(rows).toHaveLength(1);
  });
});

describe("comments", () => {
  it("tells the entry's author about a comment", async () => {
    const commentId = await comment(friend);

    const rows = await notificationsFor(author);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "entry_comment",
      actor_id: friend,
      entry_id: entryId,
      comment_id: commentId,
    });
  });

  it("says nothing about a comment on your own entry", async () => {
    await comment(author);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("tells both the comment's author and the entry's author about a reply", async () => {
    const parent = await comment(friend);
    await db.asService(`delete from notifications`);

    const reply = await comment(otherFriend, parent);

    expect(await notificationsFor(friend)).toMatchObject([
      { type: "comment_reply", actor_id: otherFriend, comment_id: reply },
    ]);
    expect(await notificationsFor(author)).toMatchObject([
      { type: "entry_comment", actor_id: otherFriend, comment_id: reply },
    ]);
  });

  it("sends the entry's author one row, not two, for a reply to their own comment", async () => {
    const parent = await comment(author);
    await comment(friend, parent);

    const rows = await notificationsFor(author);
    expect(rows).toHaveLength(1);
    expect(rows[0].type).toBe("comment_reply");
  });

  it("does not tell you about a reply to yourself", async () => {
    const parent = await comment(friend);
    await db.asService(`delete from notifications`);

    await comment(friend, parent);

    expect(await notificationsFor(friend)).toHaveLength(0);
    expect(await notificationsFor(author)).toHaveLength(1);
  });

  it("does not tell a commenter who can no longer see the entry", async () => {
    const parent = await comment(friend);
    await db.asService(`delete from notifications`);
    // friend and author fall out; the thread is no longer friend's to read.
    await db.asService(
      `delete from friendships where requester_id = $1 and addressee_id = $2`,
      [friend, author]
    );

    await comment(otherFriend, parent);

    expect(await notificationsFor(friend)).toHaveLength(0);
  });

  it("does not treat a comment on another entry as the parent", async () => {
    // Nothing in the schema ties parent_comment_id to the reply's own entry.
    const [other] = await db.asService<{ id: string; anime_id: string }>(
      `insert into entries (anime_id, entry_type, user_id, content)
       select anime_id, 'review', user_id, 'another review'
       from entries where id = $1 returning id`,
      [entryId]
    );
    const [elsewhere] = await db.asService<{ id: string }>(
      `insert into comments (entry_id, user_id, content)
       values ($1, $2, 'over here') returning id`,
      [other.id, friend]
    );
    await db.asService(`delete from notifications`);

    const reply = await comment(otherFriend, elsewhere.id);

    expect(await notificationsFor(friend)).toHaveLength(0);
    expect(await notificationsFor(author)).toMatchObject([
      { type: "entry_comment", comment_id: reply },
    ]);
    await db.asService(`delete from entries where id = $1`, [other.id]);
  });

  it("withdraws the notification when the comment is deleted", async () => {
    const commentId = await comment(friend);
    await db.asService(`delete from comments where id = $1`, [commentId]);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("lets a signed-in user comment even though they cannot write notifications", async () => {
    const rows = await db.as(
      { id: friend },
      `insert into comments (entry_id, content) values ($1, 'hi') returning id`,
      [entryId]
    );
    expect(rows).toHaveLength(1);
  });
});

describe("friend requests", () => {
  const request = async (from: string, to: string) => {
    const [row] = await db.asService<{ id: string }>(
      `insert into friendships (requester_id, addressee_id, status)
       values ($1, $2, 'pending') returning id`,
      [from, to]
    );
    return row.id;
  };

  it("tells the addressee about a request", async () => {
    const friendshipId = await request(stranger, author);

    expect(await notificationsFor(author)).toMatchObject([
      {
        type: "friend_request",
        actor_id: stranger,
        friendship_id: friendshipId,
      },
    ]);
  });

  it("swaps the request for an acceptance going the other way", async () => {
    const friendshipId = await request(stranger, author);
    await db.asService(
      `update friendships set status = 'accepted' where id = $1`,
      [friendshipId]
    );

    expect(await notificationsFor(author)).toHaveLength(0);
    expect(await notificationsFor(stranger)).toMatchObject([
      {
        type: "friend_accepted",
        actor_id: author,
        friendship_id: friendshipId,
      },
    ]);
  });

  it("withdraws the notification when the request is cancelled", async () => {
    const friendshipId = await request(stranger, author);
    await db.asService(`delete from friendships where id = $1`, [friendshipId]);
    expect(await allNotifications()).toHaveLength(0);
  });

  it("lets the addressee accept even though they cannot write notifications", async () => {
    const friendshipId = await request(stranger, author);
    const rows = await db.as(
      { id: author },
      `update friendships set status = 'accepted' where id = $1 returning id`,
      [friendshipId]
    );
    expect(rows).toHaveLength(1);
  });
});

describe("access", () => {
  let notificationId: string;

  beforeEach(async () => {
    await like(friend);
    [{ id: notificationId }] = await notificationsFor(author);
  });

  it("shows a notification to its recipient", async () => {
    const rows = await db.as({ id: author }, `select id from notifications`);
    expect(rows.map((row) => row.id)).toEqual([notificationId]);
  });

  it("hides it from everyone else, the actor included", async () => {
    for (const viewer of [friend, otherFriend, stranger]) {
      const rows = await db.as({ id: viewer }, `select id from notifications`);
      expect(rows).toHaveLength(0);
    }
  });

  it("refuses anonymous reads outright", async () => {
    const error = await db.expectRejected(
      "anon",
      `select id from notifications`
    );
    expect(error.code).toBe("42501");
  });

  it("refuses a client insert, even one naming yourself as the actor", async () => {
    const error = await db.expectRejected(
      { id: stranger },
      `insert into notifications (recipient_id, actor_id, type, entry_id, vote_id)
       select $1, $2, 'entry_like', $3, id from votes limit 1`,
      [author, stranger, entryId]
    );
    expect(error.code).toBe("42501");
  });

  it("refuses a client delete", async () => {
    const error = await db.expectRejected(
      { id: author },
      `delete from notifications where id = $1`,
      [notificationId]
    );
    expect(error.code).toBe("42501");
  });

  it("lets the recipient mark it read", async () => {
    const rows = await db.as<{ read_at: string | null }>(
      { id: author },
      `update notifications set read_at = now() where id = $1
       returning read_at`,
      [notificationId]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].read_at).not.toBeNull();
  });

  it("does not let anyone else mark it read", async () => {
    for (const other of [friend, stranger]) {
      const rows = await db.as(
        { id: other },
        `update notifications set read_at = now() where id = $1 returning id`,
        [notificationId]
      );
      expect(rows).toHaveLength(0);
    }
  });

  it("scopes a blanket mark-all-read to the caller's own rows", async () => {
    // No WHERE and no RETURNING, so the SELECT policy is not consulted and
    // the UPDATE policy's USING clause is the only thing choosing rows. With
    // it widened, this would reach the author's row and trip WITH CHECK
    // instead of quietly matching nothing.
    await expect(
      db.as({ id: stranger }, `update notifications set read_at = now()`)
    ).resolves.toEqual([]);
  });

  it.each(["actor_id", "recipient_id"])(
    "refuses the recipient rewriting %s",
    async (column) => {
      const error = await db.expectRejected(
        { id: author },
        `update notifications set ${column} = $2 where id = $1`,
        [notificationId, stranger]
      );
      expect(error.code).toBe("42501");
    }
  );

  it("refuses the recipient rewriting the type", async () => {
    const error = await db.expectRejected(
      { id: author },
      `update notifications set type = 'friend_request' where id = $1`,
      [notificationId]
    );
    expect(error.code).toBe("42501");
  });
});
