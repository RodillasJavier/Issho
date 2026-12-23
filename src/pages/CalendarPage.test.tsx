/**
 * src/pages/CalendarPage.test.tsx
 *
 * Who gets an AniList request (signed-in viewers only), the week and season
 * views restoring from the URL, setting a status in place, and what's shown
 * when AniList or the viewer's list lets the page down.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import {
  makeAiringEpisode,
  makeAnime,
  makeAnimeListEntry,
  makeCalendarMedia,
} from "../test/factories";
import {
  AniListRateLimitError,
  type AniListAiringEpisode,
  type AniListCalendarMedia,
} from "../services/anilistApi";
import { CalendarPage } from "./CalendarPage";
import type { ListEntry } from "../types/listEntry";

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));

const fetchAiringSchedule =
  vi.fn<(from: number, to: number) => Promise<AniListAiringEpisode[]>>();
const fetchSeason =
  vi.fn<(season: string, year: number) => Promise<AniListCalendarMedia[]>>();
vi.mock("../services/anilistApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/anilistApi")>()),
  fetchAiringSchedule: (from: number, to: number) =>
    fetchAiringSchedule(from, to),
  fetchSeason: (season: string, year: number) => fetchSeason(season, year),
}));
// Failures should surface at once here, not after the real backoff.
vi.mock("../api/anilistRetry", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/anilistRetry")>()),
  anilistRetryOptions: { retry: false },
}));

const followed = makeAnime({ id: "followed", anilist_id: 1 });
vi.mock("../services/supabase/anime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/anime")>()),
  fetchAllAnime: vi.fn(async () => [followed]),
}));

const fetchUserListEntries = vi.fn<() => Promise<ListEntry[]>>();
const addListEntry = vi.fn();
const updateListEntry = vi.fn();
const removeListEntry = vi.fn();
vi.mock("../services/supabase/userLists", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/userLists")>()),
  fetchUserListEntries: () => fetchUserListEntries(),
  addListEntry: (...args: unknown[]) => addListEntry(...args),
  removeListEntry: (...args: unknown[]) => removeListEntry(...args),
  updateListEntry: (...args: unknown[]) => updateListEntry(...args),
}));
const importAnimeFromAniList = vi.fn();
vi.mock("../api/animeImport", () => ({
  importAnimeFromAniList: (id: number) => importAnimeFromAniList(id),
}));

const title = (romaji: string) => ({ romaji, english: null });
const signedIn = { auth: { user: testUser() } };

beforeEach(() => {
  vi.useFakeTimers({
    now: new Date("2026-12-22T12:00:00Z"),
    // Testing Library polls with these.
    toFake: ["Date"],
  });
  fetchAiringSchedule
    .mockReset()
    .mockResolvedValue([
      makeAiringEpisode(
        "2026-12-22T09:00:00Z",
        { id: 1, title: title("Followed Show"), episodes: 12 },
        12
      ),
      makeAiringEpisode(
        "2026-12-22T15:30:00Z",
        { id: 2, title: title("Other Show") },
        3
      ),
      makeAiringEpisode(
        "2026-12-24T09:00:00Z",
        { id: 2, title: title("Other Show") },
        4
      ),
    ]);
  fetchSeason.mockReset().mockResolvedValue(
    Array.from({ length: 25 }, (_, index) =>
      makeCalendarMedia({
        id: 100 + index,
        title: title(`Season Title ${index + 1}`),
        trending: 100 - index,
        format: index === 0 ? "MOVIE" : "TV",
      })
    )
  );
  fetchUserListEntries
    .mockReset()
    .mockResolvedValue([
      makeAnimeListEntry({ anime_id: "followed", status: "watching" }),
    ]);
  updateListEntry.mockReset().mockResolvedValue({});
  addListEntry.mockReset().mockResolvedValue({});
  importAnimeFromAniList
    .mockReset()
    .mockResolvedValue(makeAnime({ id: "imported", anilist_id: 2 }));
  return () => {
    vi.useRealTimers();
  };
});

describe("who AniList is asked for", () => {
  it("invites a signed-out visitor to sign in, without asking AniList", async () => {
    renderWithProviders(<CalendarPage />, { route: "/calendar?view=season" });

    expect(screen.getByText("Sign in to see what's airing")).toBeVisible();
    expect(screen.queryByRole("group", { name: "Calendar view" })).toBeNull();
    expect(fetchAiringSchedule).not.toHaveBeenCalled();
    expect(fetchSeason).not.toHaveBeenCalled();
  });

  it("does neither while the session is still being looked up", () => {
    renderWithProviders(<CalendarPage />, { auth: { initializing: true } });

    expect(screen.queryByText("Sign in to see what's airing")).toBeNull();
    expect(fetchAiringSchedule).not.toHaveBeenCalled();
  });
});

describe("week view", () => {
  it("opens on today, with what's aired above the now line", async () => {
    renderWithProviders(<CalendarPage />, signedIn);

    const aired = await screen.findByText("Followed Show");
    expect(
      screen.getByRole("heading", { name: "Today, Dec 22" })
    ).toBeVisible();
    expect(screen.getByText("2 episodes")).toBeVisible();
    expect(screen.getByText("Finale")).toBeVisible();
    expect(screen.getByText("in 3h 30m")).toBeVisible();

    const now = screen.getByText(/^Now /);
    const following = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(aired.compareDocumentPosition(now) & following).toBeTruthy();
    expect(
      now.compareDocumentPosition(screen.getByText("Other Show")) & following
    ).toBeTruthy();

    // One request, for exactly the local week.
    expect(fetchAiringSchedule).toHaveBeenCalledExactlyOnceWith(
      Date.parse("2026-12-21T00:00:00Z") / 1000,
      Date.parse("2026-12-28T00:00:00Z") / 1000
    );
  });

  it("restores the day and My shows from the URL", async () => {
    renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar?day=2026-12-24&show=mine",
    });

    expect(
      await screen.findByText("None of your shows air this day")
    ).toBeVisible();
    expect(screen.getByText("0 of 1 episode")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Tuesday, December 22, 1 episode" })
    ).toBeVisible();
  });

  it("keeps the day in the URL, and leaves today out of it", async () => {
    const { location } = renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar",
    });
    await screen.findByText("Followed Show");

    fireEvent.click(screen.getByRole("button", { name: /December 24/ }));
    expect(location.search).toBe("?day=2026-12-24");
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(location.search).toBe("?day=2026-12-31");
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(location.search).toBe("");
  });

  it("changes a status in place, and says so if it didn't save", async () => {
    renderWithProviders(<CalendarPage />, signedIn);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Followed Show: Watching. Change status",
      })
    );
    updateListEntry.mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Completed" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save. Try again."
    );
    expect(updateListEntry).toHaveBeenCalledWith(
      expect.objectContaining({ anime_id: "followed" }),
      { status: "completed" },
      { announce: true }
    );
  });

  it("shows what did save when an add fails half way", async () => {
    fetchUserListEntries
      .mockResolvedValueOnce([])
      .mockResolvedValue([
        makeAnimeListEntry({ anime_id: "followed", status: "watching" }),
      ]);
    // The list row went in; the feed post after it didn't.
    addListEntry.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(<CalendarPage />, signedIn);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Add Followed Show to your list",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Watching" }));

    expect(
      await screen.findByRole("button", { name: /Followed Show: Watching/ })
    ).toBeEnabled();
    // Picking it again would take it off the list, so don't suggest it.
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when a removal didn't save", async () => {
    removeListEntry.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(<CalendarPage />, signedIn);

    fireEvent.click(
      await screen.findByRole("button", { name: /Followed Show: Watching/ })
    );
    fireEvent.click(screen.getByRole("button", { name: /^Watching/ }));

    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("imports a title Issho doesn't have when it's added", async () => {
    renderWithProviders(<CalendarPage />, signedIn);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add Other Show to your list" })
    );
    fireEvent.click(screen.getByRole("button", { name: "To Watch" }));

    await waitFor(() =>
      expect(addListEntry).toHaveBeenCalledWith(
        { kind: "anime", anime_id: "imported" },
        "user-1",
        "not_started",
        { announce: true }
      )
    );
    expect(importAnimeFromAniList).toHaveBeenCalledWith(2);
  });
});

describe("opening a title Issho doesn't have", () => {
  const openAndFinish = async (meanwhile: () => void) => {
    let finish!: (anime: ReturnType<typeof makeAnime>) => void;
    importAnimeFromAniList.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { location } = renderWithProviders(<CalendarPage />, signedIn);
    fireEvent.click(await screen.findByRole("button", { name: "Other Show" }));
    meanwhile();
    await act(async () => finish(makeAnime({ id: "imported", anilist_id: 2 })));
    return location;
  };

  it("goes to its page once it's imported", async () => {
    const location = await openAndFinish(() => {});
    expect(location.pathname).toBe("/anime/imported");
  });

  it("stays put if the viewer changed day in the meantime", async () => {
    const location = await openAndFinish(() =>
      fireEvent.click(screen.getByRole("button", { name: /December 24/ }))
    );
    expect(location.pathname + location.search).toMatch(/day=2026-12-24$/);
  });
});

describe("season view", () => {
  it("restores the season, filters and page from the URL", async () => {
    renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar?view=season&season=SPRING&year=2025&format=TV&page=2",
    });

    expect(await screen.findByText("24 of 25 titles")).toBeVisible();
    expect(fetchSeason).toHaveBeenCalledExactlyOnceWith("SPRING", 2025);
    // 24 TV titles, 20 to a page: the last four.
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(screen.getByText("Season Title 25")).toBeVisible();
  });

  it("opens on the current season and starts over at page 1 when it changes", async () => {
    const { location } = renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar?view=season&page=2",
    });
    await screen.findByText("Season Title 25");
    expect(fetchSeason).toHaveBeenCalledWith("FALL", 2026);

    fireEvent.click(
      within(screen.getByRole("tablist", { name: "Season" })).getByRole("tab", {
        name: "Summer",
      })
    );
    expect(location.search).toBe("?view=season&season=SUMMER");
    await waitFor(() =>
      expect(fetchSeason).toHaveBeenLastCalledWith("SUMMER", 2026)
    );
  });

  it("fetches only the year the viewer stops on", async () => {
    renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar?view=season",
    });
    await screen.findByText("Season Title 1");

    const previous = screen.getByRole("button", { name: "Previous year" });
    for (let click = 0; click < 4; click += 1) fireEvent.click(previous);
    await waitFor(() =>
      expect(fetchSeason).toHaveBeenLastCalledWith("FALL", 2022)
    );
    expect(fetchSeason).toHaveBeenCalledTimes(2);
  });

  it.each(["abcd", "1200", "2999"])(
    "reads a year of %s as this year",
    async (year) => {
      renderWithProviders(<CalendarPage />, {
        ...signedIn,
        route: `/calendar?view=season&year=${year}`,
      });
      await screen.findByText("Season Title 1");
      expect(fetchSeason).toHaveBeenCalledWith("FALL", 2026);
    }
  );
});

describe("when something fails", () => {
  it("offers another try when AniList is down", async () => {
    fetchAiringSchedule.mockRejectedValueOnce(new Error("down"));
    renderWithProviders(<CalendarPage />, signedIn);

    expect(
      await screen.findByText("AniList isn't responding right now.")
    ).toBeVisible();
    expect(screen.queryByText("Nothing scheduled this day")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Followed Show")).toBeVisible();
  });

  it("says when it's the rate limit", async () => {
    fetchSeason.mockRejectedValue(new AniListRateLimitError(30));
    renderWithProviders(<CalendarPage />, {
      ...signedIn,
      route: "/calendar?view=season",
    });
    expect(await screen.findByText(/catching its breath/)).toBeVisible();
  });

  it("still shows the schedule without the list, minus the statuses", async () => {
    fetchUserListEntries.mockRejectedValueOnce(new Error("offline"));
    renderWithProviders(<CalendarPage />, signedIn);

    expect(await screen.findByText(/Your list didn't load/)).toBeVisible();
    expect(screen.getByText("Followed Show")).toBeVisible();
    expect(screen.queryByRole("button", { name: /to your list/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("button", { name: /Followed Show: Watching/ })
    ).toBeVisible();
  });
});
