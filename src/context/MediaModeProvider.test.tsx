/**
 * src/context/MediaModeProvider.test.tsx
 *
 * The site (anime/manga) is one app-wide value remembered on the device, and
 * a page showing one particular title pulls the site along with it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MEDIA_MODE_STORAGE_KEY } from "../constants/mediaMode";
import { useMediaMode, useSyncMediaMode } from "../hooks/useMediaMode";
import type { MediaType } from "../types/database.types";
import { MediaModeProvider } from "./MediaModeProvider";
import { memoryStorage } from "../test/memoryStorage";

const Probe = ({ title }: { title?: MediaType }) => {
  const { mode, setMode } = useMediaMode();
  useSyncMediaMode(title);
  return (
    <>
      <output>{mode}</output>
      <button type="button" onClick={() => setMode("manga")}>
        manga
      </button>
      <button type="button" onClick={() => setMode("anime")}>
        anime
      </button>
    </>
  );
};

const renderProbe = (title?: MediaType) =>
  render(
    <MediaModeProvider>
      <Probe title={title} />
    </MediaModeProvider>
  );

describe("MediaModeProvider", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts on the anime site for a first-time visitor", () => {
    renderProbe();
    expect(screen.getByRole("status")).toHaveTextContent("anime");
  });

  it("remembers the last site on the device", () => {
    const first = renderProbe();
    fireEvent.click(screen.getByText("manga"));
    expect(screen.getByRole("status")).toHaveTextContent("manga");
    expect(localStorage.getItem(MEDIA_MODE_STORAGE_KEY)).toBe("manga");
    first.unmount();

    renderProbe();
    expect(screen.getByRole("status")).toHaveTextContent("manga");
  });

  it("ignores a stored value that isn't one of the two sites", () => {
    localStorage.setItem(MEDIA_MODE_STORAGE_KEY, "both");
    renderProbe();
    expect(screen.getByRole("status")).toHaveTextContent("anime");
  });

  it("still works when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    renderProbe();
    fireEvent.click(screen.getByText("manga"));
    expect(screen.getByRole("status")).toHaveTextContent("manga");
  });

  it("refuses to be used without the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/MediaModeProvider/);
    vi.restoreAllMocks();
  });
});

describe("useSyncMediaMode", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("switches to the site of the title on screen, and remembers it", () => {
    renderProbe("manga");

    expect(screen.getByRole("status")).toHaveTextContent("manga");
    expect(localStorage.getItem(MEDIA_MODE_STORAGE_KEY)).toBe("manga");
  });

  it("waits while the title is still loading", () => {
    localStorage.setItem(MEDIA_MODE_STORAGE_KEY, "manga");
    renderProbe(undefined);
    expect(screen.getByRole("status")).toHaveTextContent("manga");
  });

  it("doesn't undo the reader's own switch away from the page's site", () => {
    renderProbe("manga");
    // The wordmark's menu: switch to anime while still on the manga page,
    // for the moment before it navigates home.
    fireEvent.click(screen.getByText("anime"));
    expect(screen.getByRole("status")).toHaveTextContent("anime");
  });
});
