/**
 * src/hooks/useFeedView.test.tsx
 *
 * The feed layout's precedence (a valid `?view=` beats the remembered
 * choice, which beats the default) and its one deliberate difference from
 * useUrlParam: switching layout keeps `?page=`, since both layouts page the
 * same list at the same size.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { FEED_VIEW_STORAGE_KEY } from "../constants/feedView";
import { useFeedView } from "./useFeedView";

const Probe = () => {
  const [view, setView] = useFeedView();
  return (
    <>
      <p>{view}</p>
      <button onClick={() => setView("cards")}>cards</button>
      <button onClick={() => setView("list")}>list</button>
    </>
  );
};

describe("useFeedView", () => {
  it("defaults to cards", () => {
    renderWithProviders(<Probe />);
    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
  });

  it("uses the remembered layout when the URL has none", () => {
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, "list");
    renderWithProviders(<Probe />);
    expect(screen.getByRole("paragraph")).toHaveTextContent("list");
  });

  it("lets a valid URL value beat the remembered layout", () => {
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, "list");
    renderWithProviders(<Probe />, { route: "/?view=cards" });
    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
  });

  it("ignores an invalid URL value and an invalid stored value", () => {
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, "timeline");
    renderWithProviders(<Probe />, { route: "/?view=grid" });
    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
  });

  it("writes the layout, keeps page and other params, and remembers it", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />, {
      route: "/?filter=friends&page=3",
    });

    await user.click(screen.getByRole("button", { name: "list" }));
    expect(screen.getByRole("paragraph")).toHaveTextContent("list");
    expect(location.search).toBe("?filter=friends&page=3&view=list");
    expect(localStorage.getItem(FEED_VIEW_STORAGE_KEY)).toBe("list");

    // The default is written as an absent param.
    await user.click(screen.getByRole("button", { name: "cards" }));
    expect(location.search).toBe("?filter=friends&page=3");
    expect(localStorage.getItem(FEED_VIEW_STORAGE_KEY)).toBe("cards");
  });

  it("switches to cards from a remembered list with no URL value", async () => {
    // Cards is written as an absent param, which reads the remembered
    // choice — so that choice has to move too, or this click does nothing.
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, "list");
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />);

    await user.click(screen.getByRole("button", { name: "cards" }));
    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
    expect(location.search).toBe("");
  });

  it("ignores another tab's choice until the feed is opened again", () => {
    const { rerender } = renderWithProviders(<Probe />);
    localStorage.setItem(FEED_VIEW_STORAGE_KEY, "list");
    rerender(<Probe />);
    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
  });

  it("writes nothing when the current layout is re-selected", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />, {
      route: "/?view=list&page=2",
    });

    await user.click(screen.getByRole("button", { name: "list" }));
    expect(location.search).toBe("?view=list&page=2");
    expect(localStorage.getItem(FEED_VIEW_STORAGE_KEY)).toBeNull();
  });

  it("still switches when storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />);

    expect(screen.getByRole("paragraph")).toHaveTextContent("cards");
    await user.click(screen.getByRole("button", { name: "list" }));
    expect(screen.getByRole("paragraph")).toHaveTextContent("list");
    expect(location.search).toBe("?view=list");
  });
});
