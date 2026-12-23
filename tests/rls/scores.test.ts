/**
 * tests/rls/scores.test.ts
 *
 * Canonical scores and the rating-scale preference: the range every rating
 * column enforces, and who may set whose scale.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TestDb, createTestDatabase, createUser, dropTestDatabase } from "./db";

const DB_NAME = "issho_rls_scores";

let db: TestDb;
let alice: string;
let bob: string;
let animeId: string;

beforeAll(async () => {
  const url = await createTestDatabase(DB_NAME);
  db = await TestDb.open(url);
  alice = await createUser(db, "alice");
  bob = await createUser(db, "bob");
  [{ id: animeId }] = await db.asService<{ id: string }>(
    `insert into anime (name, description, cover_image_url, anilist_id)
     values ('Show', 'desc', 'cover.jpg', 1) returning id`
  );
}, 60_000);

afterAll(async () => {
  await db?.close();
  await dropTestDatabase(DB_NAME);
});

describe("score range", () => {
  const inserts = {
    user_anime_entries: (score: number | null) =>
      db.as(
        { id: alice },
        `insert into user_anime_entries (user_id, anime_id, score)
         values ($1, $2, $3) returning score`,
        [alice, animeId, score]
      ),
    user_franchise_entries: (score: number | null) =>
      db.as(
        { id: alice },
        `insert into user_franchise_entries (user_id, franchise_key, score)
         values ($1, 1, $2) returning score`,
        [alice, score]
      ),
    entries: (score: number | null) =>
      db.as(
        { id: alice },
        `insert into entries (user_id, anime_id, entry_type, score_value)
         values ($1, $2, 'review', $3) returning score_value as score`,
        [alice, animeId, score]
      ),
  };

  it.each(Object.entries(inserts))(
    "%s takes 1 to 100 or nothing, and refuses 0 and 101",
    async (_table, insert) => {
      for (const score of [1, 98, 100, null]) {
        expect(await insert(score)).toEqual([{ score }]);
      }
      for (const score of [0, 101]) {
        await expect(insert(score)).rejects.toThrow(/check constraint/);
      }
    }
  );

  it("refuses a write to the old column, so a stale tab can't store 8 of 100", async () => {
    await expect(
      db.as(
        { id: alice },
        `insert into user_anime_entries (user_id, anime_id, rating)
         values ($1, $2, 8)`,
        [alice, animeId]
      )
    ).rejects.toThrow(/column "rating"/);
  });
});

describe("rating scale", () => {
  const setScale = (as: string, target: string, scale: string) =>
    db.as<{ rating_scale: string }>(
      { id: as },
      `update profiles set rating_scale = $2::rating_scale
       where id = $1 returning rating_scale`,
      [target, scale]
    );

  it("starts everyone on the 10-point scale", async () => {
    const rows = await db.asService(
      `select distinct rating_scale from profiles`
    );
    expect(rows).toEqual([{ rating_scale: "point_10" }]);
  });

  it("lets a user set their own and nobody else's", async () => {
    expect(await setScale(alice, alice, "stars_5")).toEqual([
      { rating_scale: "stars_5" },
    ]);
    expect(await setScale(bob, alice, "stars_5")).toEqual([]);
  });

  it("refuses a scale the app doesn't know", async () => {
    await expect(setScale(alice, alice, "point_7")).rejects.toThrow(
      /invalid input value/
    );
  });
});
