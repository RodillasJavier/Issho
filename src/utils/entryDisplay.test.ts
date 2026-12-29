/**
 * src/utils/entryDisplay.test.ts
 *
 * What a post is named and pictured by. A series post is anchored to one
 * season, which must not be mistaken for the series itself.
 */
import { describe, expect, it } from "vitest";
import { makeAnime, makeFranchise } from "../test/factories";
import { getEntryAnimeTitle, getEntryCoverUrl } from "./entryDisplay";
import type { Entry } from "../types/database.types";

const anime = makeAnime({
  name: "MONSTERS",
  franchise_title: "MONSTERS: 103 Mercies Dragon Damnation",
  cover_image_url: "monsters.jpg",
});
const franchise = makeFranchise({
  anilist_root_id: 167404,
  display_title: "ONE PIECE",
  cover_image_url: "one-piece.jpg",
});

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: "entry-1",
  created_at: "2026-01-01T00:00:00.000Z",
  content: null,
  anime_id: anime.id,
  entry_type: "review",
  user_id: "user-1",
  score_value: null,
  status_value: null,
  franchise_key: 167404,
  anime,
  franchise,
  ...overrides,
});

describe("a series post", () => {
  it("takes its title and poster from the series", () => {
    expect(getEntryAnimeTitle(entry())).toBe("ONE PIECE");
    expect(getEntryCoverUrl(entry())).toBe("one-piece.jpg");
  });

  it("falls back to its anchor season when the series didn't load", () => {
    const orphan = entry({ franchise: undefined });
    expect(getEntryAnimeTitle(orphan)).toBe(
      "MONSTERS: 103 Mercies Dragon Damnation"
    );
    expect(getEntryCoverUrl(orphan)).toBe("monsters.jpg");
  });
});

describe("a season post", () => {
  it("keeps the season's own title and poster", () => {
    const season = entry({ franchise_key: null });
    expect(getEntryAnimeTitle(season)).toBe("MONSTERS");
    expect(getEntryCoverUrl(season)).toBe("monsters.jpg");
  });

  it("survives a title that didn't join", () => {
    const bare = entry({
      franchise_key: null,
      anime: undefined,
      franchise: undefined,
    });
    expect(getEntryAnimeTitle(bare)).toBe("Unknown Anime");
    expect(getEntryCoverUrl(bare)).toBeNull();
  });
});
