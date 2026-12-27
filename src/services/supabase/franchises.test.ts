/**
 * src/services/supabase/franchises.test.ts
 *
 * The two things these reads add on top of their queries: a stable release
 * order for a series' members, and a post lookup that never takes the posts
 * down with it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAnime, makeFranchise } from "../../test/factories";

const result = vi.fn();
const inKeys = vi.fn();

vi.mock("../../supabase-client", () => {
  const chain = {
    select: () => chain,
    eq: () => result(),
    in: (_column: string, keys: number[]) => {
      inKeys(keys);
      return result();
    },
  };
  return { default: { from: () => chain } };
});

const { fetchFranchiseMembers, fetchFranchisesByKey } =
  await import("./franchises");

beforeEach(() => {
  result.mockReset();
  inKeys.mockReset();
});

describe("fetchFranchiseMembers", () => {
  it("lists a base season before its Part 2 from the same year", async () => {
    result.mockResolvedValue({
      data: [
        makeAnime({ name: "SAKAMOTO DAYS Season 2", year: 2027 }),
        makeAnime({ name: "SAKAMOTO DAYS Part 2", year: 2025 }),
        makeAnime({ name: "SAKAMOTO DAYS", year: 2025 }),
      ],
      error: null,
    });

    const members = await fetchFranchiseMembers(177709);
    expect(members.map((member) => member.name)).toEqual([
      "SAKAMOTO DAYS",
      "SAKAMOTO DAYS Part 2",
      "SAKAMOTO DAYS Season 2",
    ]);
  });
});

describe("release order within a year", () => {
  it("puts a main season before its specials, whatever their names", async () => {
    result.mockResolvedValue({
      data: [
        makeAnime({ name: "Specials", format: "SPECIAL", year: 2014 }),
        makeAnime({ name: "The Whole Show", format: "TV_SHORT", year: 2014 }),
        makeAnime({ name: "A Film From Before", format: "MOVIE", year: 2013 }),
      ],
      error: null,
    });

    const members = await fetchFranchiseMembers(18139);
    expect(members.map((member) => member.name)).toEqual([
      "A Film From Before",
      "The Whole Show",
      "Specials",
    ]);
  });
});

describe("fetchFranchisesByKey", () => {
  it("asks for each series once and keys the rows by it", async () => {
    const row = makeFranchise({ anilist_root_id: 10 });
    result.mockResolvedValue({ data: [row], error: null });

    const byKey = await fetchFranchisesByKey([
      { franchise_key: 10 },
      { franchise_key: null },
      { franchise_key: 10 },
    ]);
    expect(inKeys).toHaveBeenCalledExactlyOnceWith([10]);
    expect(byKey.get(10)).toEqual(row);
  });

  it("makes no request when nothing is a series post", async () => {
    expect((await fetchFranchisesByKey([{ franchise_key: null }])).size).toBe(
      0
    );
    expect(inKeys).not.toHaveBeenCalled();
  });

  it("comes back empty, not thrown, when the lookup fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    result.mockResolvedValue({ data: null, error: { message: "nope" } });

    expect((await fetchFranchisesByKey([{ franchise_key: 10 }])).size).toBe(0);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
