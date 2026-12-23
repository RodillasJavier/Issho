/**
 * src/hooks/useCalendarMatches.test.tsx
 *
 * The My shows rule: a season's own status decides, else its series' does,
 * and a season nobody has imported finds its series through its prequel.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import {
  makeAnime,
  makeAnimeListEntry,
  makeCalendarMedia,
  makeEdge,
  makeFranchiseListEntry,
} from "../test/factories";
import { useCalendarMatches } from "./useCalendarMatches";
import type { AniListAiringEpisode } from "../services/anilistApi";
import type { AnimeStatus } from "../types/database.types";
import type { ListEntry } from "../types/listEntry";

const s1 = makeAnime({ id: "s1", anilist_id: 101, franchise_key: 101 });
const s2 = makeAnime({ id: "s2", anilist_id: 102, franchise_key: 101 });
const solo = makeAnime({ id: "solo", anilist_id: 200, franchise_key: 200 });

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/anime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/anime")>()),
  fetchAllAnime: vi.fn(async () => [s1, s2, solo]),
}));
const fetchUserListEntries = vi.fn<() => Promise<ListEntry[]>>();
vi.mock("../services/supabase/userLists", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/userLists")>()),
  fetchUserListEntries: () => fetchUserListEntries(),
}));

const Probe = ({ media }: { media: AniListAiringEpisode["media"] }) => {
  const { isMine, isLoaded, failed } = useCalendarMatches();
  return (
    <output>{failed ? "failed" : isLoaded ? String(isMine(media)) : ""}</output>
  );
};

const expectMine = async (
  media: AniListAiringEpisode["media"],
  list: ListEntry[],
  expected: string
) => {
  fetchUserListEntries.mockResolvedValue(list);
  renderWithProviders(<Probe media={media} />, { auth: { user: testUser() } });
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(expected)
  );
};

const season = (anime_id: string, status: AnimeStatus) =>
  makeAnimeListEntry({ anime_id, status });
const series = (status: AnimeStatus) =>
  makeFranchiseListEntry({ franchise_key: 101, status });

const known = makeCalendarMedia({ id: 102 });
/** A season Issho has no row for, following `prequelId`. */
const unknownAfter = (prequelId: number) =>
  makeCalendarMedia({
    id: 999,
    relations: { edges: [makeEdge("PREQUEL", { id: prequelId })] },
  });

describe("useCalendarMatches isMine", () => {
  beforeEach(() => {
    fetchUserListEntries.mockReset();
  });

  it("counts a season you're watching", () =>
    expectMine(known, [season("s2", "watching")], "true"));

  it("lets the season's own status beat the series'", () =>
    expectMine(known, [season("s2", "dropped"), series("watching")], "false"));

  it("falls back to the series' status", () =>
    expectMine(known, [series("watching")], "true"));

  it("counts a new season when you finished the one before", () =>
    expectMine(known, [season("s1", "completed")], "true"));

  it("skips a series you marked completed", () =>
    expectMine(
      known,
      [season("s1", "completed"), series("completed")],
      "false"
    ));

  it("skips a series you dropped", () =>
    expectMine(known, [season("s1", "dropped")], "false"));

  it("finds an unimported season's series through its prequel", () =>
    expectMine(unknownAfter(102), [series("watching")], "true"));

  it("skips an unimported season of a series you marked completed", () =>
    expectMine(unknownAfter(102), [series("completed")], "false"));

  it("counts an unimported second season after a finished standalone first", () =>
    expectMine(unknownAfter(200), [season("solo", "completed")], "true"));

  it("skips an unimported sequel to something you only plan to watch", () =>
    expectMine(unknownAfter(200), [season("solo", "not_started")], "false"));

  it("ignores other relations", () =>
    expectMine(
      makeCalendarMedia({
        id: 999,
        relations: { edges: [makeEdge("SPIN_OFF", { id: 200 })] },
      }),
      [season("solo", "watching")],
      "false"
    ));

  it("reports a list that wouldn't load", async () => {
    fetchUserListEntries.mockImplementation(async () => {
      throw new Error("offline");
    });
    renderWithProviders(<Probe media={known} />, {
      auth: { user: testUser() },
    });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("failed")
    );
  });
});
