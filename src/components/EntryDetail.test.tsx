/**
 * src/components/EntryDetail.test.tsx
 *
 * The author's-take card's rules, which are easy to regress without anything
 * throwing:
 * - live values come from the author's list, with placeholders (never the
 *   frozen post values) until that read settles;
 * - the "no longer in their list" note appears only when the read says the
 *   entry is gone, not when it fails;
 * - editing your own status from the entry page writes list state only and
 *   never posts to the feed.
 *
 * Mocks sit at the per-table service layer, under the real userLists facade,
 * so these exercise the same routing (and announce choice) the app does.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { EntryDetail } from "./EntryDetail";
import type { Entry, UserAnimeEntry } from "../types/database.types";

// #region Fixtures
const AUTHOR_ID = "author-1";

const entryRow = (overrides: Partial<Entry> = {}): Entry => ({
  id: "entry-1",
  created_at: "2026-01-01T00:00:00.000Z",
  content: "Holds up.",
  anime_id: "anime-1",
  entry_type: "review",
  user_id: AUTHOR_ID,
  score_value: 80,
  status_value: "completed",
  franchise_key: null,
  likes_count: 0,
  dislikes_count: 0,
  comment_count: 0,
  user_vote: null,
  profile: {
    id: AUTHOR_ID,
    username: "bob",
    bio: null,
    avatar_url: null,
    rating_scale: "point_10",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  ...overrides,
});

const listRow = (overrides: Partial<UserAnimeEntry> = {}): UserAnimeEntry => ({
  id: "list-1",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  user_id: AUTHOR_ID,
  anime_id: "anime-1",
  status: "watching",
  score: 60,
  review: null,
  ...overrides,
});

let currentEntry: Entry = entryRow();
// #endregion Fixtures

// #region Mocks
vi.mock("../supabase-client", () => {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: currentEntry, error: null }),
  };
  return { default: { from: () => chain } };
});

const getUserAnimeEntry = vi.fn();
const updateUserAnimeEntry = vi.fn();
const updateUserAnimeEntryFields = vi.fn();

vi.mock("../services/supabase/userAnimeList", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../services/supabase/userAnimeList")
  >()),
  getUserAnimeEntry: (...args: unknown[]) => getUserAnimeEntry(...args),
  updateUserAnimeEntry: (...args: unknown[]) => updateUserAnimeEntry(...args),
  updateUserAnimeEntryFields: (...args: unknown[]) =>
    updateUserAnimeEntryFields(...args),
  countCompletedAnimeEntries: async () => 0,
}));

vi.mock("../hooks/useFranchiseMembers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../hooks/useFranchiseMembers")>()),
  useFranchiseMembers: () => ({
    franchiseMembers: [],
    isMultiEntryFranchise: false,
  }),
}));

vi.mock("../services/supabase/votes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/votes")>()),
  getVotes: async () => [],
}));

vi.mock("../services/supabase/comments", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/comments")>()),
  fetchComments: async () => [],
}));

vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: async () => null,
}));
// #endregion Mocks

const renderAs = (userId: string) =>
  renderWithProviders(<EntryDetail entryId="entry-1" />, {
    auth: { user: testUser({ id: userId }) },
  });

const takeCard = async () =>
  (await screen.findByRole("heading", { name: /take/i })).closest("section")!;

beforeEach(() => {
  currentEntry = entryRow();
  getUserAnimeEntry.mockReset();
  updateUserAnimeEntry.mockReset();
  updateUserAnimeEntryFields.mockReset();
});

describe("EntryDetail author's take", () => {
  it("shows placeholders, not the frozen values, until the author's list answers", async () => {
    let answer!: (row: UserAnimeEntry) => void;
    getUserAnimeEntry.mockImplementation(
      () => new Promise((resolve) => (answer = resolve))
    );
    renderAs("viewer-1");

    const card = await takeCard();
    expect(card).not.toHaveTextContent("8");
    expect(card).not.toHaveTextContent("Completed");

    answer(listRow({ status: "watching", score: 60 }));

    await waitFor(() => expect(card).toHaveTextContent("Watching"));
    expect(card).toHaveTextContent("6");
    expect(card).toHaveTextContent("Live from bob's list.");
    expect(card).not.toHaveTextContent("no longer in");
  });

  it("falls back to the post's values, labelled, when the author dropped it", async () => {
    getUserAnimeEntry.mockResolvedValue(null);
    renderAs("viewer-1");

    const card = await takeCard();
    await waitFor(() =>
      expect(card).toHaveTextContent("As of posting — no longer in bob's list")
    );
    expect(card).toHaveTextContent("Completed");
    expect(card).toHaveTextContent("8");
  });

  it("doesn't claim the author dropped it when the read fails", async () => {
    getUserAnimeEntry.mockRejectedValue(new Error("network down"));
    renderAs("viewer-1");

    const card = await takeCard();
    // renderWithProviders turns query retries off, so this settles at once.
    await waitFor(() =>
      expect(card).toHaveTextContent(
        "Couldn't load bob's list — showing the values as posted."
      )
    );
    expect(card).not.toHaveTextContent("no longer in");
  });
});

describe("EntryDetail own entry", () => {
  it("edits your status as list state only, without posting to the feed", async () => {
    getUserAnimeEntry.mockResolvedValue(
      listRow({ user_id: AUTHOR_ID, status: "completed", score: 80 })
    );
    updateUserAnimeEntryFields.mockResolvedValue(
      listRow({ status: "watching", score: 80 })
    );
    renderAs(AUTHOR_ID);

    await screen.findByRole("heading", { name: "Your take" });
    await userEvent.click(
      await screen.findByRole("button", { name: /completed/i })
    );
    await userEvent.click(screen.getByRole("button", { name: "Watching" }));

    await waitFor(() =>
      expect(updateUserAnimeEntryFields).toHaveBeenCalledWith("list-1", {
        status: "watching",
      })
    );
    expect(updateUserAnimeEntry).not.toHaveBeenCalled();
  });
});
