/**
 * src/services/supabase/userAnimeList.test.ts
 *
 * Removing a season also clears the posts it generated. A whole-series post
 * can share that season's anime_id, and deleting it would take its votes and
 * comments along, so the delete has to be limited to season posts.
 */
import { expect, it, vi } from "vitest";

const filters: Record<string, unknown[][]> = {};

vi.mock("../../supabase-client", () => ({
  default: {
    from: (table: string) => {
      const log = (filters[table] ??= []);
      const chain = {
        select: () => chain,
        delete: () => chain,
        eq: (...args: unknown[]) => (log.push(["eq", ...args]), chain),
        is: (...args: unknown[]) => (log.push(["is", ...args]), chain),
        in: (...args: unknown[]) => (log.push(["in", ...args]), chain),
        single: async () => ({
          data: { user_id: "user-1", anime_id: "season-1" },
          error: null,
        }),
        then: (done: (result: { error: null }) => void) =>
          done({ error: null }),
      };
      return chain;
    },
  },
}));

const { removeUserAnimeEntry } = await import("./userAnimeList");

it("leaves whole-series posts alone when a season is removed", async () => {
  await removeUserAnimeEntry("list-entry-1");

  expect(filters.entries).toEqual([
    ["eq", "user_id", "user-1"],
    ["eq", "anime_id", "season-1"],
    ["is", "franchise_key", null],
    ["in", "entry_type", ["rating", "status_update"]],
  ]);
});
