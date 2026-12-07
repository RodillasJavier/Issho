/**
 * src/hooks/useOpenSuggestion.test.tsx
 *
 * Opening an AniList suggestion imports it first. One import at a time (each
 * walks the sequel chain on a rate-limited API), the term is only recorded
 * once the import led somewhere, and an import that resolves after the
 * search was closed doesn't drag the viewer to the title's page.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";
import { makeAnime, makeMedia } from "../test/factories";
import { remoteSuggestion } from "../utils/searchSuggestions";
import { useOpenSuggestion } from "./useOpenSuggestion";
import type { Anime } from "../types/database.types";
import type { SearchSuggestion } from "../utils/searchSuggestions";

// The real client needs VITE_SUPABASE_ANON_KEY, which CI doesn't set.
vi.mock("../supabase-client", () => ({ default: {} }));
const importAnimeFromAniList = vi.fn<(id: number) => Promise<Anime>>();
vi.mock("../api/animeImport", () => ({
  importAnimeFromAniList: (id: number) => importAnimeFromAniList(id),
}));

const suggestion = remoteSuggestion(makeMedia({ id: 42 }));
const otherSuggestion = remoteSuggestion(makeMedia({ id: 43 }));
const localRow: SearchSuggestion = {
  kind: "local",
  id: "local-x",
  href: "/series/7",
  title: "Local",
  meta: "",
  coverUrl: null,
  status: null,
};
const imported = makeAnime({ name: "Imported", anilist_id: 42 });

const Probe = ({
  active,
  onCommit,
}: {
  active: boolean;
  onCommit: (term: string) => void;
}) => {
  const { open, openingId } = useOpenSuggestion(onCommit, active);
  return (
    <>
      <button type="button" onClick={() => void open(suggestion, "spy")}>
        open
      </button>
      <button type="button" onClick={() => void open(otherSuggestion, "spy")}>
        open other
      </button>
      <button type="button" onClick={() => void open(localRow, "local")}>
        open local
      </button>
      <output>{openingId ?? "idle"}</output>
    </>
  );
};

/** An import that resolves only when the test says so. */
const deferredImport = () => {
  let resolve!: (anime: Anime) => void;
  importAnimeFromAniList.mockReturnValue(
    new Promise<Anime>((done) => {
      resolve = done;
    })
  );
  return (anime: Anime) => act(async () => resolve(anime));
};

describe("useOpenSuggestion", () => {
  beforeEach(() => {
    importAnimeFromAniList.mockReset();
  });

  it("imports once however many times the row is clicked, then opens it", async () => {
    const finish = deferredImport();
    const onCommit = vi.fn();
    const { location } = renderWithProviders(
      <Probe active onCommit={onCommit} />
    );

    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("open"));
    expect(importAnimeFromAniList).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();

    await finish(imported);
    await waitFor(() =>
      expect(location.pathname).toBe(`/anime/${imported.id}`)
    );
    expect(onCommit).toHaveBeenCalledWith("spy");
  });

  it("stays put if the search was closed before the import finished", async () => {
    const finish = deferredImport();
    const onCommit = vi.fn();
    const { location, rerender } = renderWithProviders(
      <Probe active onCommit={onCommit} />
    );

    fireEvent.click(screen.getByText("open"));
    rerender(<Probe active={false} onCommit={onCommit} />);
    await finish(imported);

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("idle")
    );
    expect(location.pathname).toBe("/");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("lets a local result open mid-import, and the import then stays quiet", async () => {
    const finish = deferredImport();
    const { location } = renderWithProviders(
      <Probe active onCommit={vi.fn()} />
    );

    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("open local"));
    await waitFor(() => expect(location.pathname).toBe("/series/7"));

    await finish(imported);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("idle")
    );
    expect(location.pathname).toBe("/series/7");
  });

  it("lets a different AniList row supersede one still importing", async () => {
    const resolvers: ((anime: Anime) => void)[] = [];
    importAnimeFromAniList.mockImplementation(
      () => new Promise<Anime>((done) => void resolvers.push(done))
    );
    const other = makeAnime({ name: "Other", anilist_id: 43 });
    const { location } = renderWithProviders(
      <Probe active onCommit={vi.fn()} />
    );

    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("open other"));
    expect(importAnimeFromAniList).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent(otherSuggestion.id);

    // The first one landing late neither navigates nor clears the spinner.
    await act(async () => resolvers[0](imported));
    expect(location.pathname).toBe("/");
    expect(screen.getByRole("status")).toHaveTextContent(otherSuggestion.id);

    await act(async () => resolvers[1](other));
    await waitFor(() => expect(location.pathname).toBe(`/anime/${other.id}`));
  });

  it("goes back to a row still importing if it's opened again", async () => {
    const resolvers: ((anime: Anime) => void)[] = [];
    importAnimeFromAniList.mockImplementation(
      () => new Promise<Anime>((done) => void resolvers.push(done))
    );
    const other = makeAnime({ name: "Other", anilist_id: 43 });
    const { location } = renderWithProviders(
      <Probe active onCommit={vi.fn()} />
    );

    fireEvent.click(screen.getByText("open"));
    fireEvent.click(screen.getByText("open other"));
    fireEvent.click(screen.getByText("open"));
    expect(importAnimeFromAniList).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent(suggestion.id);

    await act(async () => resolvers[1](other));
    expect(location.pathname).toBe("/");
    await act(async () => resolvers[0](imported));
    await waitFor(() =>
      expect(location.pathname).toBe(`/anime/${imported.id}`)
    );
  });

  it("doesn't record a search whose import failed", async () => {
    importAnimeFromAniList.mockRejectedValue(new Error("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onCommit = vi.fn();
    const { location } = renderWithProviders(
      <Probe active onCommit={onCommit} />
    );

    fireEvent.click(screen.getByText("open"));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("idle")
    );
    expect(onCommit).not.toHaveBeenCalled();
    expect(location.pathname).toBe("/");
  });
});
