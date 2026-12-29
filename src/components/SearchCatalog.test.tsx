/**
 * src/components/SearchCatalog.test.tsx
 *
 * Where the browse page links to the calendar: while browsing the anime site,
 * and nowhere else.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";
import { makeAnime } from "../test/factories";
import { SearchCatalog } from "./SearchCatalog";

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/anime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/anime")>()),
  fetchAllAnime: vi.fn(async () => [makeAnime({ genres: "Drama" })]),
}));

const calendarLink = () =>
  screen.queryByRole("link", { name: "Airing calendar" });

describe("calendar link", () => {
  it("shows while browsing anime", async () => {
    renderWithProviders(<SearchCatalog />, { route: "/search" });
    await screen.findByRole("heading", { name: "Browse anime" });
    expect(calendarLink()).toHaveAttribute("href", "/calendar");
  });

  it("stays with a genre picked", async () => {
    renderWithProviders(<SearchCatalog />, { route: "/search?genre=Drama" });
    await screen.findByRole("heading", { name: "Drama anime" });
    expect(calendarLink()).toBeInTheDocument();
  });

  it("is left out of search results", async () => {
    renderWithProviders(<SearchCatalog />, { route: "/search?q=test" });
    await screen.findByRole("heading", { name: "Results for “test”" });
    expect(calendarLink()).toBeNull();
  });

  it("is left out on the manga site", async () => {
    renderWithProviders(<SearchCatalog />, {
      route: "/search",
      mediaMode: "manga",
    });
    await screen.findByRole("heading", { name: "Browse manga" });
    expect(calendarLink()).toBeNull();
  });
});
