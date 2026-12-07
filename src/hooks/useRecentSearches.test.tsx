/**
 * src/hooks/useRecentSearches.test.tsx
 *
 * Recent searches are per account, so until the session lookup settles
 * there's no knowing whose to show or where to record one.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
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

/** In-memory storage: Node's own experimental `localStorage` global shadows
 * jsdom's in this environment and is unusable without a backing file. */
const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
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
});
