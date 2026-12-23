/**
 * tests/rls/writeOwnership.test.ts
 *
 * Who may WRITE what. visibility.test.ts covers the read side of the privacy
 * model and friendships.test.ts the one table that grants access; this file
 * covers the rest of the write surface — that a row can only be created,
 * changed or removed by the user it belongs to.
 *
 * Attackers here are usually the owner's *friend*, not a stranger: a friend
 * can see the owner's rows, so a write policy is the only thing in the way.
 * Against a stranger the SELECT policy hides the row first and a broken write
 * policy would go unnoticed.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TestDb, createTestDatabase, createUser, dropTestDatabase } from "./db";

const DB_NAME = "issho_rls_write_ownership";
/** Both an RLS refusal and a missing column privilege report this code. */
const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

let db: TestDb;
let owner: string;
let friend: string;
let stranger: string;
let animeId: string;
let otherAnimeId: string;
let ownerEntry: string;
let ownerListRow: string;
let ownerSeriesRow: string;
let ownerComment: string;
let ownerVote: string;

beforeAll(async () => {
  const url = await createTestDatabase(DB_NAME);
  db = await TestDb.open(url);

  owner = await createUser(db, "owner");
  friend = await createUser(db, "friend");
  stranger = await createUser(db, "stranger");

  [{ id: animeId }] = await db.asService<{ id: string }>(
    `insert into anime (name, description, cover_image_url, anilist_id, franchise_key)
     values ('Test Show', 'desc', 'cover.jpg', 1, 1) returning id`
  );
  [{ id: otherAnimeId }] = await db.asService<{ id: string }>(
    `insert into anime (name, description, cover_image_url, anilist_id, franchise_key)
     values ('Other Show', 'desc', 'cover.jpg', 2, 2) returning id`
  );

  [{ id: ownerEntry }] = await db.asService<{ id: string }>(
    `insert into entries (anime_id, entry_type, user_id, content)
     values ($1, 'review', $2, 'owner review') returning id`,
    [animeId, owner]
  );
  [{ id: ownerListRow }] = await db.asService<{ id: string }>(
    `insert into user_anime_entries (user_id, anime_id, status, rating, review)
     values ($1, $2, 'completed', 9, 'private notes') returning id`,
    [owner, animeId]
  );
  [{ id: ownerSeriesRow }] = await db.asService<{ id: string }>(
    `insert into user_franchise_entries (user_id, franchise_key, status)
     values ($1, 1, 'watching') returning id`,
    [owner]
  );
  [{ id: ownerComment }] = await db.asService<{ id: string }>(
    `insert into comments (entry_id, user_id, content)
     values ($1, $2, 'owner comment') returning id`,
    [ownerEntry, owner]
  );
  [{ id: ownerVote }] = await db.asService<{ id: string }>(
    `insert into votes (entry_id, user_id, vote) values ($1, $2, 1) returning id`,
    [ownerEntry, owner]
  );

  await db.asService(
    `insert into friendships (requester_id, addressee_id, status)
     values ($1, $2, 'accepted')`,
    [owner, friend]
  );
}, 60_000);

afterAll(async () => {
  await db?.close();
  await dropTestDatabase(DB_NAME);
});

describe("entries", () => {
  // The INSERT policy used to be `with check (true)`, and `user_id` only
  // *defaults* to auth.uid(), so any member could post under any name and the
  // forged post appeared in the victim's friends' feeds as theirs. `comments`
  // had the identical hole, closed in 20260808171640.
  it("refuses an entry posted under someone else's user_id", async () => {
    const error = await db.expectRejected(
      { id: stranger },
      `insert into entries (anime_id, entry_type, user_id, content)
       values ($1, 'review', $2, 'forged')`,
      [animeId, owner]
    );
    expect(error.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  // The exact column set publishEntry sends. INSERT is granted per column, so
  // this is also what fails first if the grant and the composer drift apart.
  it("lets a user post as themselves, with every column the app sends", async () => {
    const rows = await db.as<{ user_id: string }>(
      { id: owner },
      `insert into entries
         (user_id, anime_id, entry_type, content, rating_value, status_value,
          franchise_key)
       values ($1, $2, 'review', 'mine', 8, 'completed', 1)
       returning user_id`,
      [owner, animeId]
    );
    expect(rows[0].user_id).toBe(owner);
  });

  it("fills in user_id when the client leaves it out", async () => {
    const rows = await db.as<{ user_id: string }>(
      { id: owner },
      `insert into entries (anime_id, entry_type, content)
       values ($1, 'review', 'mine') returning user_id`,
      [animeId]
    );
    expect(rows[0].user_id).toBe(owner);
  });

  // Both feeds order by created_at, so a post dated 2099 used to sit on top of
  // the logged-out homepage for good.
  it("does not let the client choose created_at or id", async () => {
    const dated = await db.expectRejected(
      { id: owner },
      `insert into entries (anime_id, entry_type, content, created_at)
       values ($1, 'review', 'pinned', '2099-01-01')`,
      [animeId]
    );
    expect(dated.code).toBe(INSUFFICIENT_PRIVILEGE);

    const numbered = await db.expectRejected(
      { id: owner },
      `insert into entries (id, anime_id, entry_type, content)
       values (gen_random_uuid(), $1, 'review', 'chosen id')`,
      [animeId]
    );
    expect(numbered.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  // A column added to `entries` lands here: either add it to the INSERT grant
  // or, if the server owns it, to this list.
  it("grants INSERT on every column except id and created_at", async () => {
    const rows = await db.asService<{ column_name: string }>(
      `select column_name::text
       from information_schema.columns
       where table_schema = 'public' and table_name = 'entries'
         and not has_column_privilege(
           'authenticated', 'public.entries', column_name::text, 'INSERT')
       order by 1`
    );
    expect(rows.map((row) => row.column_name)).toEqual(["created_at", "id"]);
  });

  // No UPDATE policy exists, so the grant is what keeps a future one from
  // re-opening id, created_at and user_id by accident.
  it("gives anon no INSERT and nobody UPDATE", async () => {
    const [granted] = await db.asService<Record<string, boolean>>(
      `select
         has_any_column_privilege('anon', 'public.entries', 'INSERT')
           as anon_insert,
         has_any_column_privilege('anon', 'public.entries', 'UPDATE')
           as anon_update,
         has_any_column_privilege('authenticated', 'public.entries', 'UPDATE')
           as member_update`
    );
    expect(granted).toEqual({
      anon_insert: false,
      anon_update: false,
      member_update: false,
    });
  });

  // get_public_feed returns `content` whole, so an unbounded review was a way
  // for one member to make the logged-out homepage a multi-megabyte download.
  it("caps a review at 10,000 characters", async () => {
    const rows = await db.as<{ length: number }>(
      { id: owner },
      `insert into entries (anime_id, entry_type, content)
       values ($1, 'review', repeat('あ', 10000))
       returning char_length(content) as length`,
      [animeId]
    );
    expect(rows[0].length).toBe(10000);

    const error = await db.expectRejected(
      { id: owner },
      `insert into entries (anime_id, entry_type, content)
       values ($1, 'review', repeat('A', 10001))`,
      [animeId]
    );
    expect(error.code).toBe(CHECK_VIOLATION);
  });
});

describe("user_anime_entries", () => {
  // UPDATE's USING used to be `auth.uid() is not null`, so the only check was
  // on the *new* row: a friend could rewrite `user_id` to themselves, which
  // moved the row (status, rating and notes) into their list and out of the
  // owner's. `votes` had the same shape, fixed in 20260808074426.
  it("does not let a friend change or take over a list row", async () => {
    const edited = await db.as(
      { id: friend },
      `update user_anime_entries set rating = 1 where id = $1 returning id`,
      [ownerListRow]
    );
    expect(edited).toHaveLength(0);

    const taken = await db.as(
      { id: friend },
      `update user_anime_entries set user_id = $2 where id = $1 returning id`,
      [ownerListRow, friend]
    );
    expect(taken).toHaveLength(0);
  });

  it("lets the owner update their own row", async () => {
    const rows = await db.as<{ rating: number }>(
      { id: owner },
      `update user_anime_entries set rating = 7 where id = $1 returning rating`,
      [ownerListRow]
    );
    expect(rows[0].rating).toBe(7);
  });

  // WITH CHECK is what stops an owner handing a row to someone else, which
  // would let them plant entries in another user's list.
  it("does not let the owner reassign their row to someone else", async () => {
    const error = await db.expectRejected(
      { id: owner },
      `update user_anime_entries set user_id = $2 where id = $1`,
      [ownerListRow, friend]
    );
    expect(error.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("refuses a row inserted into someone else's list", async () => {
    const error = await db.expectRejected(
      { id: friend },
      `insert into user_anime_entries (user_id, anime_id, status)
       values ($1, $2, 'dropped')`,
      [owner, otherAnimeId]
    );
    expect(error.code).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("user_franchise_entries", () => {
  it("does not let a friend change or take over a series row", async () => {
    const edited = await db.as(
      { id: friend },
      `update user_franchise_entries set rating = 1 where id = $1 returning id`,
      [ownerSeriesRow]
    );
    expect(edited).toHaveLength(0);

    const taken = await db.as(
      { id: friend },
      `update user_franchise_entries set user_id = $2 where id = $1 returning id`,
      [ownerSeriesRow, friend]
    );
    expect(taken).toHaveLength(0);
  });
});

describe("deleting someone else's row", () => {
  // Ids are read lazily: the table below is built before beforeAll runs.
  it.each([
    ["entries", () => ownerEntry],
    ["user_anime_entries", () => ownerListRow],
    ["user_franchise_entries", () => ownerSeriesRow],
    ["comments", () => ownerComment],
    ["votes", () => ownerVote],
  ] as const)("does not let a friend delete from %s", async (table, id) => {
    const rows = await db.as(
      { id: friend },
      `delete from ${table} where id = $1 returning id`,
      [id()]
    );
    expect(rows).toHaveLength(0);
  });
});

describe("profiles", () => {
  it("does not let anyone edit someone else's profile", async () => {
    const rows = await db.as(
      { id: stranger },
      `update profiles set bio = 'defaced' where id = $1 returning id`,
      [owner]
    );
    expect(rows).toHaveLength(0);
  });

  // Asserts on the code: with the policy gone this insert still fails, on the
  // foreign key to auth.users, and "rejected" alone would not notice.
  it("refuses a profile created for another id", async () => {
    const error = await db.expectRejected(
      { id: stranger },
      `insert into profiles (id, username) values (gen_random_uuid(), 'ghost')`
    );
    expect(error.code).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("anime catalogue", () => {
  it("gives anon no write", async () => {
    const rows = await db.as(
      "anon",
      `update anime set name = 'defaced' where id = $1 returning id`,
      [animeId]
    );
    expect(rows).toHaveLength(0);
  });

  it("does not let a member delete a title", async () => {
    const rows = await db.as(
      { id: stranger },
      `delete from anime where id = $1 returning id`,
      [animeId]
    );
    expect(rows).toHaveLength(0);
  });

  // The catalogue is filled by the AniList import, which writes from the
  // browser. What a member may write is being reworked along with that import,
  // so those rules are pinned there rather than here.
  it.todo("pins what a member may write once the import rework lands");
});

// Catalog-driven, so a user-content table added later is covered before
// anyone writes a test for it. It checks that the comparison is present, not
// that nothing ORs around it — the per-table tests above do that.
describe("write policies on tables with a user_id", () => {
  // Without this the policy check below passes vacuously: a table that never
  // enabled row level security has no policies to find fault with.
  it("only exist on tables with row level security on", async () => {
    const rows = await db.asService<{ relname: string }>(
      `select c.relname::text
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute a on a.attrelid = c.oid
       where n.nspname = 'public'
         and c.relkind in ('r', 'p')
         and a.attname = 'user_id' and not a.attisdropped
         and not c.relrowsecurity
       order by 1`
    );
    expect(rows).toEqual([]);
  });

  it("all compare auth.uid() to user_id, on the old row and the new", async () => {
    const rows = await db.asService<{ tablename: string; policyname: string }>(
      `select p.tablename::text, p.policyname::text
       from pg_policies p
       where p.schemaname = 'public'
         and p.cmd <> 'SELECT'
         and exists (
           select 1 from information_schema.columns c
           where c.table_schema = 'public'
             and c.table_name = p.tablename
             and c.column_name = 'user_id')
         -- INSERT has no USING and DELETE no WITH CHECK; an UPDATE without
         -- WITH CHECK reuses USING. So each side falls back to the other.
         and not (
           coalesce(p.qual, p.with_check, '') ~ $1
           and coalesce(p.with_check, p.qual, '') ~ $1)
       order by 1, 2`,
      [String.raw`auth\.uid\(\)( AS uid\))? = user_id`]
    );
    expect(rows).toEqual([]);
  });
});

describe("table privileges", () => {
  // `grant all` hands the API roles TRUNCATE, which row level security does
  // not apply to, plus REFERENCES, TRIGGER and MAINTAIN. PostgREST exposes no
  // way to use them, but that left "anon empties the database" one definer
  // function away. Fails for any table a later migration grants ALL on.
  it("gives the API roles nothing beyond the four DML privileges", async () => {
    const rows = await db.asService<{
      relname: string;
      rolname: string;
      privilege: string;
    }>(
      `select c.relname, r.rolname, p.privilege
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       cross join (values ('anon'), ('authenticated')) r(rolname)
       cross join (values ('TRUNCATE'), ('REFERENCES'), ('TRIGGER'), ('MAINTAIN'))
         p(privilege)
       where n.nspname = 'public'
         and c.relkind in ('r', 'v', 'm', 'p', 'f')
         and has_table_privilege(r.rolname, c.oid, p.privilege)
       order by 1, 2, 3`
    );
    expect(rows).toEqual([]);
  });
});
