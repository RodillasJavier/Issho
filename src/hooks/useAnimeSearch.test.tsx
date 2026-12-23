/**
 * src/hooks/useAnimeSearch.test.tsx
 *
 * The search shared by the navbar and /search: local matches ranked and
 * grouped by franchise, AniList only for signed-in viewers (never fired by
 * this app for anonymous sessions), AniList hits already in Issho folded into
 * the local results, and a rate limit surfaced rather than slept out.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { makeAnime, makeMedia } from "../test/factories";
import { AniListRateLimitError } from "../services/anilistApi";
import { useAnimeSearch } from "./useAnimeSearch";

const catalog = [
  makeAnime({
    name: "Shingeki Notes",
    description: "A documentary",
    anilist_id: 900,
  }),
  makeAnime({
    name: "Attack on Titan",
    anilist_id: 16498,
    franchise_key: 1,
    year: 2013,
  }),
  makeAnime({
    name: "Attack on Titan Season 2",
    anilist_id: 20958,
    franchise_key: 1,
    year: 2017,
  }),
  makeAnime({ name: "Cooking Show", description: "Not about shingeki" }),
  makeAnime({
    name: "Shingeki no Kyojin (manga)",
    anilist_id: 53390,
    media_type: "manga",
  }),
];

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/anime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/anime")>()),
  fetchAllAnime: vi.fn(async () => catalog),
}));

const searchAnimeFromAniList = vi.fn();
vi.mock("../api/animeSearch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/animeSearch")>()),
  searchAnimeFromAniList: (query: string, mediaType: string) =>
    searchAnimeFromAniList(query, mediaType),
}));

const Probe = ({
  query,
  settledQuery = query,
}: {
  query: string;
  settledQuery?: string;
}) => {
  const search = useAnimeSearch({ query, settledQuery });
  return (
    <pre data-testid="out">
      {JSON.stringify({
        local: search.localResults.map((r) => r.group.title),
        remote: search.remoteResults.map((m) => m.id),
        signInHint: search.showSignInHint,
        rateLimited: search.rateLimited,
        pending: search.remotePending,
      })}
    </pre>
  );
};

const read = () => JSON.parse(screen.getByTestId("out").textContent ?? "{}");

describe("useAnimeSearch", () => {
  beforeEach(() => {
    searchAnimeFromAniList.mockReset();
  });

  it("never queries AniList for a signed-out visitor, and says sign in instead", async () => {
    renderWithProviders(<Probe query="shingeki" />);

    await waitFor(() => expect(read().local.length).toBeGreaterThan(0));
    expect(searchAnimeFromAniList).not.toHaveBeenCalled();
    expect(read().signInHint).toBe(true);
  });

  it("ranks title matches above description matches", async () => {
    renderWithProviders(<Probe query="shingeki" />);

    await waitFor(() =>
      expect(read().local).toEqual(["Shingeki Notes", "Cooking Show"])
    );
  });

  it("folds AniList hits Issho already has into local results, grouped by franchise", async () => {
    searchAnimeFromAniList.mockResolvedValue([
      // Romaji title Issho doesn't store, but the row is already imported.
      makeMedia({ id: 20958 }),
      makeMedia({ id: 5 }),
    ]);
    renderWithProviders(<Probe query="kyojin" />, {
      auth: { user: testUser() },
    });

    await waitFor(() => expect(read().remote).toEqual([5]));
    expect(searchAnimeFromAniList).toHaveBeenCalledWith("kyojin", "anime");
    expect(read().local).toEqual(["Attack on Titan"]);
    expect(read().signInHint).toBe(false);
  });

  it("doesn't show the previous term's AniList hits while the new one settles", async () => {
    searchAnimeFromAniList.mockResolvedValue([
      makeMedia({ id: 20958 }),
      makeMedia({ id: 5 }),
    ]);
    // The box already says "kyojinx"; AniList still holds "kyojin"'s answer.
    renderWithProviders(<Probe query="kyojinx" settledQuery="kyojin" />, {
      auth: { user: testUser() },
    });

    await waitFor(() =>
      expect(searchAnimeFromAniList).toHaveBeenCalledWith("kyojin", "anime")
    );
    await waitFor(() => expect(read().pending).toBe(true));
    expect(read().remote).toEqual([]);
    expect(read().local).toEqual([]);
  });

  it("surfaces a rate limit instead of silently waiting it out", async () => {
    searchAnimeFromAniList.mockRejectedValue(new AniListRateLimitError(0));
    renderWithProviders(<Probe query="naruto" />, {
      auth: { user: testUser() },
    });

    await waitFor(() => expect(read().rateLimited).toBe(true));
  });

  it("searches only the manga half of the catalog on the manga site", async () => {
    searchAnimeFromAniList.mockResolvedValue([
      // Already imported as a manga: folds into local, not "from AniList".
      makeMedia({ id: 53390, type: "MANGA" }),
      makeMedia({ id: 77, type: "MANGA" }),
    ]);
    renderWithProviders(<Probe query="shingeki" />, {
      auth: { user: testUser() },
      mediaMode: "manga",
    });

    await waitFor(() => expect(read().remote).toEqual([77]));
    expect(searchAnimeFromAniList).toHaveBeenCalledWith("shingeki", "manga");
    // "Shingeki Notes" and "Cooking Show" match the text but are anime.
    expect(read().local).toEqual(["Shingeki no Kyojin (manga)"]);
  });

  it("keeps manga out of the anime site's results", async () => {
    renderWithProviders(<Probe query="kyojin" />);

    await waitFor(() => expect(read().pending).toBe(false));
    expect(read().local).toEqual([]);
  });
});
