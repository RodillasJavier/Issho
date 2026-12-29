/**
 * src/pages/FranchisePage.test.tsx
 *
 * The series header has to describe the show, not whichever entry happens to
 * sit at the start of AniList's prequel chain or to have aired on TV (#98).
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";
import { makeAnime } from "../test/factories";
import type { Anime } from "../types/database.types";
import { FranchisePage } from "./FranchisePage";

let members: Anime[] = [];

vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/franchises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/franchises")>()),
  fetchFranchiseMembers: vi.fn(async () => members),
}));

const renderSeries = (key: number) =>
  renderWithProviders(<FranchisePage />, {
    route: `/series/${key}`,
    path: "/series/:franchiseKey",
  });

describe("FranchisePage header", () => {
  it("isn't titled after a later season that happens to be the TV one", async () => {
    const sakamoto = { franchise_key: 177709 };
    members = [
      makeAnime({
        ...sakamoto,
        anilist_id: 177709,
        name: "SAKAMOTO DAYS",
        format: "ONA",
        year: 2025,
      }),
      makeAnime({
        ...sakamoto,
        anilist_id: 204363,
        name: "SAKAMOTO DAYS Season 2",
        format: "TV",
        year: 2027,
      }),
    ];
    renderSeries(177709);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      /^SAKAMOTO DAYS$/
    );
  });

  it("describes the show, not the special its chain starts at", async () => {
    const onePiece = { franchise_key: 167404 };
    members = [
      makeAnime({
        ...onePiece,
        anilist_id: 21,
        name: "ONE PIECE",
        name_japanese: "ワンピース",
        format: "TV",
        year: 1999,
        genres: "Adventure",
        description: "Gold Roger was known as the Pirate King.",
        banner_image_url: "https://example.test/one-piece.jpg",
      }),
      makeAnime({
        ...onePiece,
        anilist_id: 167404,
        name: "MONSTERS",
        name_japanese: "モンスターズ",
        format: "ONA",
        year: 2024,
        genres: "Drama",
        description: "The tale of Ryuuma.",
        banner_image_url: "https://example.test/monsters.jpg",
      }),
    ];
    const { container } = renderSeries(167404);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      /^ONE PIECE$/
    );
    expect(screen.getByText("ワンピース · 1999–2024")).toBeInTheDocument();
    expect(
      screen.getByText("Gold Roger was known as the Pirate King.")
    ).toBeInTheDocument();
    expect(screen.queryByText("The tale of Ryuuma.")).not.toBeInTheDocument();
    expect(screen.getByText("Adventure")).toBeInTheDocument();
    expect(screen.queryByText("Drama")).not.toBeInTheDocument();
    expect(
      container.querySelector('img[src="https://example.test/one-piece.jpg"]')
    ).toBeInTheDocument();
  });
});
