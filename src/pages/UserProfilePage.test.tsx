/**
 * src/pages/UserProfilePage.test.tsx
 *
 * The profile list arrives in two stages: the list entries, then metadata for
 * series tracked with none of their seasons (the `franchises` view). Until
 * the second lands, those cards read "Unknown Series", so a search can match
 * fewer cards than it will. Back to `?q=…&page=2` must not be clamped to
 * page 1 against that shorter interim list (#51).
 */
import { describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import type { Anime, Franchise } from "../types/database.types";
import type { ListEntry } from "../types/listEntry";
import { UserProfilePage } from "./UserProfilePage";

vi.mock("../supabase-client", () => ({ default: {} }));

const OWNER_ID = "user-1";
const ORPHAN_KEY = 9000;

// 12 standalone shows (one full page) plus one series tracked only at the
// series level, oldest so it sorts last onto page 2.
const entries: ListEntry[] = [
  ...Array.from({ length: 12 }, (_, i): ListEntry => {
    const updatedAt = new Date(Date.UTC(2026, 5, 20 - i)).toISOString();
    return {
      kind: "anime",
      id: `ua-${i}`,
      user_id: OWNER_ID,
      anime_id: `anime-${i}`,
      status: "watching",
      rating: null,
      review: null,
      created_at: updatedAt,
      updated_at: updatedAt,
      anime: {
        id: `anime-${i}`,
        anilist_id: i + 1,
        franchise_key: null,
        name: `Naruto ${i + 1}`,
      } as Anime,
    };
  }),
  {
    kind: "franchise",
    id: "uf-orphan",
    user_id: OWNER_ID,
    franchise_key: ORPHAN_KEY,
    status: "watching",
    rating: null,
    review: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

let resolveFranchises: (rows: Franchise[]) => void = () => {};

vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileByUsername: vi.fn(async () => ({
    id: OWNER_ID,
    username: "alice",
    bio: null,
    avatar_url: null,
    created_at: "2026-01-01T00:00:00.000Z",
  })),
}));

vi.mock("../services/supabase/userLists", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/userLists")>()),
  fetchUserListEntries: vi.fn(async () => entries),
}));

vi.mock("../services/supabase/franchises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/franchises")>()),
  fetchFranchises: vi.fn(
    () =>
      new Promise<Franchise[]>((resolve) => {
        resolveFranchises = resolve;
      })
  ),
}));

vi.mock("../services/supabase/friendships", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../services/supabase/friendships")
  >()),
  getFriends: vi.fn(async () => []),
}));

describe("UserProfilePage pagination", () => {
  it("keeps ?page= until the series-only cards have loaded", async () => {
    const route = "/profile/alice?q=naruto&page=2";
    const { location } = renderWithProviders(<UserProfilePage />, {
      auth: { user: testUser({ id: OWNER_ID }) },
      route,
      path: "/profile/:username",
    });

    // Season cards render while the series metadata is still pending: 12
    // matches, one page, yet the viewer's page 2 stays in the URL.
    expect(await screen.findByText("Naruto 1")).toBeInTheDocument();
    expect(location.search).toBe("?q=naruto&page=2");

    await act(async () => {
      resolveFranchises([
        {
          anilist_root_id: ORPHAN_KEY,
          title: null,
          display_title: "Naruto Shippuden",
          member_count: 2,
          first_year: 2007,
          last_year: 2017,
          cover_image_url: null,
          banner_image_url: null,
        },
      ]);
    });

    expect(await screen.findByText("Naruto Shippuden")).toBeInTheDocument();
    expect(screen.queryByText("Naruto 1")).not.toBeInTheDocument();
    expect(location.search).toBe("?q=naruto&page=2");
  });
});
