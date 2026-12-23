/**
 * src/api/animeImport.test.ts
 *
 * Importing a manga: it lands flat (no franchise key, no backbone import —
 * the relation walk only understands anime), and anything outside the
 * formats the manga site carries is refused before it reaches the database.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAnime, makeMedia } from "../test/factories";
import type { AniListMedia } from "../services/anilistApi";
import type { AnimeInsert } from "../types/database.types";

const upserts: (AnimeInsert | AnimeInsert[])[] = [];
let existingRow: unknown = null;

// A just-enough stand-in for the supabase-js query builder: `.maybeSingle()`
// answers the "already imported?" lookup, `.upsert(...)` records what would
// be written.
vi.mock("../supabase-client", () => {
  const builder = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => ({ data: existingRow, error: null }),
    upsert: (rows: AnimeInsert | AnimeInsert[]) => {
      upserts.push(rows);
      const result = {
        select: () => ({
          single: async () => ({
            data: { ...makeAnime(), ...(rows as AnimeInsert) },
            error: null,
          }),
        }),
        then: (resolve: (value: { error: null }) => void) =>
          resolve({ error: null }),
      };
      return result;
    },
  };
  return { default: { from: () => builder } };
});

const getMediaById = vi.fn<(id: number) => Promise<AniListMedia | null>>();
vi.mock("../services/anilistApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/anilistApi")>()),
  getMediaById: (id: number) => getMediaById(id),
  withRetry: <T>(run: () => Promise<T>) => run(),
}));

const resolveFranchiseKey = vi.fn();
const collectBackbone = vi.fn();
vi.mock("../services/anilistFranchise", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/anilistFranchise")>()),
  createKnownFranchiseLookup: () => vi.fn(),
  resolveFranchiseKey: (...args: unknown[]) => resolveFranchiseKey(...args),
  collectBackbone: (...args: unknown[]) => collectBackbone(...args),
}));

const { importAnimeFromAniList } = await import("./animeImport");

describe("importAnimeFromAniList", () => {
  beforeEach(() => {
    upserts.length = 0;
    existingRow = null;
    getMediaById.mockReset();
    resolveFranchiseKey.mockReset();
    collectBackbone.mockReset();
  });

  it("imports a manga flat: no franchise resolution, no backbone", async () => {
    getMediaById.mockResolvedValue(
      makeMedia({ id: 30002, type: "MANGA", format: "MANGA", chapters: 327 })
    );

    const row = await importAnimeFromAniList(30002);

    expect(resolveFranchiseKey).not.toHaveBeenCalled();
    expect(collectBackbone).not.toHaveBeenCalled();
    expect(upserts).toHaveLength(1);
    expect(upserts[0]).toMatchObject({
      anilist_id: 30002,
      media_type: "manga",
      chapter_count: 327,
      franchise_key: null,
      franchise_title: null,
    });
    expect(row.media_type).toBe("manga");
  });

  it("imports a one-shot too", async () => {
    getMediaById.mockResolvedValue(
      makeMedia({ id: 5, type: "MANGA", format: "ONE_SHOT" })
    );

    await importAnimeFromAniList(5);

    expect(upserts[0]).toMatchObject({
      media_type: "manga",
      format: "ONE_SHOT",
    });
  });

  it.each(["NOVEL", null])(
    "refuses a %s — light novels are not on the manga site",
    async (format) => {
      getMediaById.mockResolvedValue(
        makeMedia({ id: 6, type: "MANGA", format })
      );

      await expect(importAnimeFromAniList(6)).rejects.toThrow(/format/);
      expect(upserts).toHaveLength(0);
    }
  );

  it("still resolves the franchise and imports the backbone for an anime", async () => {
    const franchise = { key: 100, title: "Frieren" };
    getMediaById.mockResolvedValue(makeMedia({ id: 101 }));
    resolveFranchiseKey.mockResolvedValue(franchise);
    collectBackbone.mockResolvedValue([
      makeMedia({ id: 100 }),
      makeMedia({ id: 101 }),
    ]);

    await importAnimeFromAniList(101);

    expect(resolveFranchiseKey).toHaveBeenCalledTimes(1);
    expect(upserts[0]).toMatchObject({
      anilist_id: 101,
      media_type: "anime",
      franchise_key: 100,
    });
    // The sibling season, but not the one just imported.
    expect((upserts[1] as AnimeInsert[]).map((row) => row.anilist_id)).toEqual([
      100,
    ]);
  });

  it("returns the existing row without asking AniList again", async () => {
    existingRow = makeAnime({
      anilist_id: 30002,
      media_type: "manga",
      updated_at: new Date().toISOString(),
    });

    const row = await importAnimeFromAniList(30002);

    expect(row).toBe(existingRow);
    expect(getMediaById).not.toHaveBeenCalled();
  });
});
