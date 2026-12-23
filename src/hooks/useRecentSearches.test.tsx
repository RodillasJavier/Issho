/**
 * src/hooks/useRecentSearches.test.tsx
 *
 * Recent searches are per account, so until the session lookup settles
 * there's no knowing whose to show or where to record one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { memoryStorage } from "../test/memoryStorage";
import { useRecentSearches } from "./useRecentSearches";

const Probe = () => {
  const { recent, remember } = useRecentSearches();
  return (
    <>
      <output>{recent.join(",")}</output>
      <button type="button" onClick={() => remember("frieren")}>
        remember
      </button>
    </>
  );
};

describe("useRecentSearches", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    localStorage.setItem("issho.recentSearches.anon", '["anon-term"]');
    localStorage.setItem("issho.recentSearches.user-1", '["mine"]');
  });

  it("shows and records nothing while the session is unresolved", () => {
    renderWithProviders(<Probe />, { auth: { initializing: true } });

    expect(screen.getByRole("status")).toHaveTextContent("");
    fireEvent.click(screen.getByText("remember"));
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(localStorage.getItem("issho.recentSearches.anon")).toBe(
      '["anon-term"]'
    );
  });

  it("keeps each account's searches apart", () => {
    renderWithProviders(<Probe />, { auth: { user: testUser() } });

    expect(screen.getByRole("status")).toHaveTextContent("mine");
    fireEvent.click(screen.getByText("remember"));
    expect(screen.getByRole("status")).toHaveTextContent("frieren,mine");
    expect(localStorage.getItem("issho.recentSearches.anon")).toBe(
      '["anon-term"]'
    );
  });

  it("keeps the manga site's searches apart from the anime site's", () => {
    renderWithProviders(<Probe />, {
      auth: { user: testUser() },
      mediaMode: "manga",
    });

    // The anime site's "mine" is not offered here.
    expect(screen.getByRole("status")).toHaveTextContent("");
    fireEvent.click(screen.getByText("remember"));
    expect(screen.getByRole("status")).toHaveTextContent("frieren");
    expect(localStorage.getItem("issho.recentSearches.manga.user-1")).toBe(
      '["frieren"]'
    );
    expect(localStorage.getItem("issho.recentSearches.user-1")).toBe(
      '["mine"]'
    );
  });
});
