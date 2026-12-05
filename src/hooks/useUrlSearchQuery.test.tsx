/**
 * src/hooks/useUrlSearchQuery.test.tsx
 *
 * A search box backed by `?q=`: restored from the URL on mount (Back from a
 * result), written once typing settles, and — only when `dropsPage` — resets
 * the list's page on the keystroke.
 */
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { useUrlSearchQuery } from "./useUrlSearchQuery";

const Probe = ({ dropsPage }: { dropsPage: boolean }) => {
  const { query, setQuery } = useUrlSearchQuery(10, dropsPage);
  return (
    <input
      aria-label="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
    />
  );
};

describe("useUrlSearchQuery", () => {
  it("restores the box from ?q=", () => {
    renderWithProviders(<Probe dropsPage />, { route: "/?q=frieren" });
    expect(screen.getByLabelText("search")).toHaveValue("frieren");
  });

  it("writes the settled text and drops page when dropsPage", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe dropsPage />, {
      route: "/?page=3",
    });
    await user.type(screen.getByLabelText("search"), "abc");
    await waitFor(() => expect(location.search).toBe("?q=abc"));
  });

  it("keeps page when not dropsPage, and clears q when emptied", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe dropsPage={false} />, {
      route: "/?page=3",
    });
    const box = screen.getByLabelText("search");
    await user.type(box, "abc");
    await waitFor(() => expect(location.search).toBe("?page=3&q=abc"));
    await user.clear(box);
    await waitFor(() => expect(location.search).toBe("?page=3"));
  });
});
