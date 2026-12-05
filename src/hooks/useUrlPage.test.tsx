/**
 * src/hooks/useUrlPage.test.tsx
 *
 * The load-gating contract #51 depends on: a `?page=` is never rewritten
 * until the caller says its list is complete (or Back to page 3 would land
 * on page 1 while the data loads), is rewritten to match the screen once it
 * is, and partial items still render in the meantime.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { useUrlPage } from "./useUrlPage";

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

const Probe = ({
  items,
  isLoaded,
}: {
  items: number[] | undefined;
  isLoaded?: boolean;
}) => {
  const { pageNumber, pageCount, pageItems, goNext } = useUrlPage(
    items,
    2,
    isLoaded
  );
  return (
    <>
      <p data-testid="page">
        {pageNumber + 1}/{pageCount}
      </p>
      <p data-testid="items">{pageItems.join(",")}</p>
      <button onClick={goNext}>next</button>
    </>
  );
};

describe("useUrlPage", () => {
  it("leaves ?page= alone while items are undefined", () => {
    const { location } = renderWithProviders(<Probe items={undefined} />, {
      route: "/?page=3",
    });
    expect(location.search).toBe("?page=3");
  });

  it("restores the requested page once items arrive", () => {
    const { location, rerender } = renderWithProviders(
      <Probe items={undefined} />,
      { route: "/?page=3" }
    );
    rerender(<Probe items={range(6)} />);
    expect(screen.getByTestId("page")).toHaveTextContent("3/3");
    expect(screen.getByTestId("items")).toHaveTextContent("5,6");
    expect(location.search).toBe("?page=3");
  });

  it("renders partial items without rewriting the URL until isLoaded", () => {
    const { location, rerender } = renderWithProviders(
      <Probe items={range(2)} isLoaded={false} />,
      { route: "/?page=3" }
    );
    // Clamped for display, but the URL still holds the viewer's page.
    expect(screen.getByTestId("items")).toHaveTextContent("1,2");
    expect(location.search).toBe("?page=3");

    rerender(<Probe items={range(6)} isLoaded />);
    expect(screen.getByTestId("items")).toHaveTextContent("5,6");
    expect(location.search).toBe("?page=3");
  });

  it("rewrites an out-of-range page once loaded", () => {
    const { location } = renderWithProviders(<Probe items={range(3)} />, {
      route: "/?page=9",
    });
    expect(screen.getByTestId("page")).toHaveTextContent("2/2");
    expect(location.search).toBe("?page=2");
  });

  it.each(["0", "abc", "1"])("normalizes ?page=%s away", (raw) => {
    const { location } = renderWithProviders(<Probe items={range(6)} />, {
      route: `/?page=${raw}&other=1`,
    });
    expect(screen.getByTestId("page")).toHaveTextContent("1/3");
    expect(location.search).toBe("?other=1");
  });

  it("writes the next page 1-indexed", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe items={range(6)} />);
    await user.click(screen.getByRole("button", { name: "next" }));
    expect(location.search).toBe("?page=2");
  });
});
