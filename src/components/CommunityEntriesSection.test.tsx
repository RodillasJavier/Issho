/**
 * src/components/CommunityEntriesSection.test.tsx
 *
 * Covers pagination state kept in the URL (`useUrlPage`): the page survives
 * as `?page=` so Back from an entry restores it (#51), an out-of-range page
 * is clamped once entries have loaded (a background refetch returning fewer
 * rows, or a stale link) but not before, and an unrelated `entries` change
 * leaves the page alone. All easy to regress silently since none throws —
 * the symptom is a stuck/empty page, or a Back that lands on page 1.
 *
 * The section renders a Pagination instance at both the top and the bottom
 * of the list, sharing one `pageNumber` — queries use getAllByRole and
 * assertions check every match, so a future change that lets the two drift
 * out of sync would fail here.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { CommunityEntriesSection } from "./CommunityEntriesSection";
import type { Entry } from "../types/database.types";

vi.mock("../supabase-client", () => ({ default: {} }));

let idCounter = 0;
const makeEntry = (overrides: Partial<Entry> = {}): Entry => ({
  id: `entry-${(idCounter += 1)}`,
  created_at: "2026-01-01T00:00:00.000Z",
  content: null,
  anime_id: "anime-1",
  entry_type: "status_update",
  user_id: "user-1",
  rating_value: null,
  status_value: null,
  franchise_key: null,
  likes_count: 0,
  dislikes_count: 0,
  comment_count: 0,
  user_vote: null,
  ...overrides,
});

const makeEntries = (count: number): Entry[] =>
  Array.from({ length: count }, () => makeEntry());

const prevPageButtons = () =>
  screen.getAllByRole("button", { name: "Previous page" });
const nextPageButtons = () =>
  screen.getAllByRole("button", { name: "Next page" });

const expectAll = (buttons: HTMLElement[], state: "enabled" | "disabled") => {
  expect(buttons).toHaveLength(2); // top + bottom instance
  for (const button of buttons) {
    if (state === "enabled") expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
  }
};

describe("CommunityEntriesSection pagination", () => {
  it("writes the page to the URL when paging forward and back", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(
      <CommunityEntriesSection entries={makeEntries(25)} emptyMessage="empty" />
    );

    await user.click(nextPageButtons()[0]);
    expect(location.search).toBe("?page=2");
    expectAll(prevPageButtons(), "enabled");

    // Page 1 is the bare URL, not `?page=1`.
    await user.click(prevPageButtons()[0]);
    expect(location.search).toBe("");
    expectAll(prevPageButtons(), "disabled");
  });

  it("restores the page from the URL on mount (Back from an entry)", () => {
    renderWithProviders(
      <CommunityEntriesSection
        entries={makeEntries(25)}
        emptyMessage="empty"
      />,
      { route: "/anime/a?page=3" }
    );

    expect(screen.getAllByText("Page 3/3")).toHaveLength(2);
    expectAll(nextPageButtons(), "disabled");
  });

  it("does not clamp a URL page away while entries are still loading", () => {
    const { location, rerender } = renderWithProviders(
      <CommunityEntriesSection entries={undefined} emptyMessage="empty" />,
      { route: "/anime/a?page=2" }
    );

    expect(location.search).toBe("?page=2");

    rerender(
      <CommunityEntriesSection entries={makeEntries(25)} emptyMessage="empty" />
    );

    expect(location.search).toBe("?page=2");
    expect(screen.getAllByText("Page 2/3")).toHaveLength(2);
  });

  it("does not reset the page when entries change identity", async () => {
    const user = userEvent.setup();
    const entries = makeEntries(25);
    const { rerender } = renderWithProviders(
      <CommunityEntriesSection entries={entries} emptyMessage="empty" />
    );

    await user.click(nextPageButtons()[0]);
    expectAll(prevPageButtons(), "enabled");

    // New array reference (e.g. a vote mutation patched the cache) — the
    // page should not snap back to 1.
    rerender(
      <CommunityEntriesSection entries={[...entries]} emptyMessage="empty" />
    );

    expectAll(prevPageButtons(), "enabled");
  });

  it("clamps the page down, in the URL too, when entries shrink below it", async () => {
    const user = userEvent.setup();
    const { location, rerender } = renderWithProviders(
      <CommunityEntriesSection entries={makeEntries(25)} emptyMessage="empty" />
    );

    await user.click(nextPageButtons()[0]);
    await user.click(nextPageButtons()[0]);
    expect(location.search).toBe("?page=3");
    expectAll(nextPageButtons(), "disabled");

    // The feed query refetched and now returns fewer entries than would
    // fill the page the viewer was sitting on. Shrinks to 15 (still 2 pages
    // at 10/page) rather than down to a single page, so Pagination doesn't
    // self-hide and the clamp itself stays observable.
    rerender(
      <CommunityEntriesSection entries={makeEntries(15)} emptyMessage="empty" />
    );

    expect(screen.getAllByText("Page 2/2")).toHaveLength(2);
    expect(location.search).toBe("?page=2");
  });

  it("hides pagination entirely once the entries fit on a single page", () => {
    const { rerender } = renderWithProviders(
      <CommunityEntriesSection entries={makeEntries(25)} emptyMessage="empty" />
    );

    expect(prevPageButtons()).toHaveLength(2);

    // Shrinks to a single page's worth of entries — Pagination self-hides
    // rather than showing a useless "Page 1/1" with both buttons disabled.
    rerender(
      <CommunityEntriesSection entries={makeEntries(5)} emptyMessage="empty" />
    );

    expect(
      screen.queryAllByRole("button", { name: "Previous page" })
    ).toHaveLength(0);
    expect(screen.queryAllByRole("button", { name: "Next page" })).toHaveLength(
      0
    );
  });
});
