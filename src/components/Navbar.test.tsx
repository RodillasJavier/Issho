/**
 * src/components/Navbar.test.tsx
 *
 * Which destinations the navbar offers, in what order, and what's lit on
 * /search: Browse while browsing, the search box once something is typed.
 */
import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { Navbar } from "./Navbar";
import type { MediaType } from "../types/database.types";

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: vi.fn(async () => ({ username: "alice", avatar_url: null })),
}));
vi.mock("./NotificationBell", () => ({ NotificationBell: () => null }));

const pill = () =>
  within(
    within(screen.getByRole("navigation", { name: "Main" })).getByRole("list")
  );

describe("destinations", () => {
  it.each<MediaType>(["anime", "manga"])(
    "are the same on the %s site, with search last",
    async (mediaMode) => {
      renderWithProviders(<Navbar />, {
        mediaMode,
        auth: { user: testUser() },
      });

      expect(
        await screen.findByRole("link", { name: "My List" })
      ).toHaveAttribute("href", "/profile/alice");
      const items = pill().getAllByRole("listitem");
      expect(items.map((item) => item.textContent)).toEqual([
        "Feed",
        "Post",
        "Browse",
        "My List",
        "",
      ]);
      expect(
        within(items[4]).getByRole("combobox", { name: `Search ${mediaMode}` })
      ).toBeInTheDocument();
    }
  );
});

describe("clicking an item while the search has focus", () => {
  // Losing focus on the press moves the row, so a real click would miss.
  it.each(["Feed", "Browse", "My List"])(
    "keeps the row still until %s is clicked, then closes the search",
    async (name) => {
      const user = userEvent.setup();
      renderWithProviders(<Navbar />, { auth: { user: null } });
      const item = pill().getByRole("link", { name });
      const search = pill().getByRole("combobox");
      await user.click(search);

      await user.pointer({ keys: "[MouseLeft>]", target: item });
      expect(search).toHaveFocus();
      await user.pointer({ keys: "[/MouseLeft]", target: item });
      expect(search).not.toHaveFocus();
    }
  );
});

describe("on /search", () => {
  const browse = () => pill().getByRole("link", { name: "Browse" });

  it.each(["/search", "/search?genre=Drama"])(
    "lights Browse at %s",
    (route) => {
      renderWithProviders(<Navbar />, { route });
      expect(browse()).toHaveAttribute("aria-current", "page");
    }
  );

  it("leaves Browse unlit for results, and shows the query", () => {
    renderWithProviders(<Navbar />, { route: "/search?q=frieren" });
    expect(browse()).not.toHaveAttribute("aria-current", "page");
    expect(pill().getByRole("searchbox")).toHaveValue("frieren");
  });
});
