/**
 * src/hooks/useUrlSearchQuery.test.tsx
 *
 * A search box backed by `?q=`: restored from the URL on mount (Back from a
 * result), written on every keystroke (so a click inside the debounce window
 * still leaves the search in history), and — only when `dropsPage` — resets
 * the list's page in the same write.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router";
import { renderWithProviders } from "../test/renderWithProviders";
import { useUrlSearchQuery } from "./useUrlSearchQuery";

// A delay long enough that nothing in these tests waits it out: the URL
// must not depend on the debounce.
const Probe = ({ dropsPage }: { dropsPage: boolean }) => {
  const { query, setQuery, settledQuery } = useUrlSearchQuery(
    60_000,
    dropsPage
  );
  return (
    <>
      <input
        aria-label="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p data-testid="settled">{settledQuery}</p>
      <Link to="?q=frieren">elsewhere</Link>
    </>
  );
};

describe("useUrlSearchQuery", () => {
  it("restores the box from ?q=", () => {
    renderWithProviders(<Probe dropsPage />, { route: "/?q=frieren" });
    expect(screen.getByLabelText("search")).toHaveValue("frieren");
  });

  it("writes every keystroke before the debounce, dropping page when dropsPage", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe dropsPage />, {
      route: "/?page=3",
    });
    const box = screen.getByLabelText("search");
    await user.type(box, "abc");
    expect(box).toHaveValue("abc");
    expect(location.search).toBe("?q=abc");
    // Consumers still see the debounced value.
    expect(screen.getByTestId("settled")).toHaveTextContent("");
  });

  it("keeps page when not dropsPage, and clears q when emptied", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe dropsPage={false} />, {
      route: "/?page=3",
    });
    const box = screen.getByLabelText("search");
    await user.type(box, "abc");
    expect(location.search).toBe("?page=3&q=abc");
    await user.clear(box);
    expect(location.search).toBe("?page=3");
  });

  it("takes the URL's value when it changes to something it didn't write", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe dropsPage />);
    const box = screen.getByLabelText("search");
    await user.type(box, "abc");
    await user.click(screen.getByRole("link", { name: "elsewhere" }));
    expect(location.search).toBe("?q=frieren");
    expect(box).toHaveValue("frieren");
    expect(screen.getByTestId("settled")).toHaveTextContent("frieren");
  });
});
