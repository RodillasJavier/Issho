/**
 * src/components/calendar/AiringCalendarCard.test.tsx
 *
 * The feed's calendar card counts the current week's episodes of the viewer's
 * own shows, and stays a working link when there are none to count.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithProviders, testUser } from "../../test/renderWithProviders";
import {
  makeAiringEpisode,
  makeAnime,
  makeAnimeListEntry,
} from "../../test/factories";
import { toDayKey } from "../../utils/calendar";
import { AiringCalendarCard } from "./AiringCalendarCard";
import type { AniListAiringEpisode } from "../../services/anilistApi";
import type { ListEntry } from "../../types/listEntry";

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../../supabase-client", () => ({ default: {} }));

const fetchAiringSchedule =
  vi.fn<(from: number, to: number) => Promise<AniListAiringEpisode[]>>();
vi.mock("../../services/anilistApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../services/anilistApi")>()),
  fetchAiringSchedule: (from: number, to: number) =>
    fetchAiringSchedule(from, to),
}));
vi.mock("../../api/anilistRetry", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/anilistRetry")>()),
  anilistRetryOptions: { retry: false },
}));
vi.mock("../../services/supabase/anime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../services/supabase/anime")>()),
  fetchAllAnime: vi.fn(async () => [
    makeAnime({ id: "followed", anilist_id: 1 }),
  ]),
}));
const fetchUserListEntries = vi.fn<() => Promise<ListEntry[]>>();
vi.mock("../../services/supabase/userLists", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../services/supabase/userLists")
  >()),
  fetchUserListEntries: () => fetchUserListEntries(),
}));

const signedIn = { auth: { user: testUser() } };
const card = () => screen.getByRole("link", { name: /Airing calendar/ });

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T12:00:00Z"),
    // Testing Library polls with these.
    toFake: ["Date"],
  });
  fetchAiringSchedule.mockReset();
  fetchUserListEntries
    .mockReset()
    .mockResolvedValue([
      makeAnimeListEntry({ anime_id: "followed", status: "watching" }),
    ]);
  return () => {
    vi.useRealTimers();
  };
});

describe("AiringCalendarCard", () => {
  it("counts this week's episodes of the viewer's shows only", async () => {
    fetchAiringSchedule.mockResolvedValue([
      makeAiringEpisode("2026-12-22T09:00:00Z", { id: 1 }, 3),
      makeAiringEpisode("2026-12-24T09:00:00Z", { id: 1 }, 4),
      makeAiringEpisode("2026-12-24T09:00:00Z", { id: 2 }, 8),
    ]);
    renderWithProviders(<AiringCalendarCard />, signedIn);

    await waitFor(() =>
      expect(card()).toHaveTextContent("2 episodes this week")
    );
    expect(card()).toHaveAttribute("href", "/calendar");

    // The week the calendar opens on, Monday to Monday, so its cache is shared.
    const [from, to] = fetchAiringSchedule.mock.calls[0];
    expect(toDayKey(new Date(from * 1000))).toBe("2026-12-21");
    expect(toDayKey(new Date(to * 1000))).toBe("2026-12-28");
  });

  it("is a plain link when none of them air", async () => {
    fetchAiringSchedule.mockResolvedValue([
      makeAiringEpisode("2026-12-24T09:00:00Z", { id: 2 }, 8),
    ]);
    const { queryClient } = renderWithProviders(
      <AiringCalendarCard />,
      signedIn
    );

    await waitFor(() => expect(fetchAiringSchedule).toHaveBeenCalled());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(card()).toHaveTextContent("See what's airing");
  });

  it("doesn't ask AniList for someone who follows nothing", async () => {
    fetchUserListEntries.mockResolvedValue([
      makeAnimeListEntry({ anime_id: "followed", status: "dropped" }),
    ]);
    const { queryClient } = renderWithProviders(
      <AiringCalendarCard />,
      signedIn
    );

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(card()).toHaveTextContent("See what's airing");
    expect(fetchAiringSchedule).not.toHaveBeenCalled();
  });

  it("is a plain link when AniList fails", async () => {
    fetchAiringSchedule.mockRejectedValue(new Error("down"));
    const { queryClient } = renderWithProviders(
      <AiringCalendarCard />,
      signedIn
    );

    await waitFor(() => expect(fetchAiringSchedule).toHaveBeenCalled());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(card()).toHaveTextContent("See what's airing");
  });
});
