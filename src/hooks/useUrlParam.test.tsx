/**
 * src/hooks/useUrlParam.test.tsx
 *
 * The rules every URL-backed filter relies on: an invalid value reads as the
 * default, the default is written as an absent param, and every change drops
 * `page` — otherwise a filter switch strands the viewer on a page number
 * that belongs to the previous filter.
 */
import { describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { isOneOf } from "../utils/enumGuard";
import { useUrlParam } from "./useUrlParam";

type Color = "red" | "blue";
const isColor = isOneOf<Color>(["red", "blue"]);

const Probe = () => {
  const [color, setColor] = useUrlParam<Color>("color", "red", isColor);
  return (
    <>
      <p>{color}</p>
      <button onClick={() => setColor("red")}>red</button>
      <button onClick={() => setColor("blue")}>blue</button>
    </>
  );
};

describe("useUrlParam", () => {
  it("falls back to the default for an invalid value", () => {
    renderWithProviders(<Probe />, { route: "/?color=green" });
    expect(screen.getByRole("paragraph")).toHaveTextContent("red");
  });

  it("writes the value and drops page, leaving other params alone", async () => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />, {
      route: "/?page=3&other=1",
    });

    await user.click(screen.getByRole("button", { name: "blue" }));
    expect(screen.getByRole("paragraph")).toHaveTextContent("blue");
    expect(location.search).toBe("?other=1&color=blue");

    await user.click(screen.getByRole("button", { name: "red" }));
    expect(location.search).toBe("?other=1");
  });

  it.each([
    ["blue", "?color=blue&page=3"],
    ["red", "?color=red&page=3"], // the default, spelled out
    ["red", "?color=green&page=3"], // invalid, so it reads as the default
  ])("keeps page when %s is re-selected from %s", async (name, route) => {
    const user = userEvent.setup();
    const { location } = renderWithProviders(<Probe />, { route });

    await user.click(screen.getByRole("button", { name }));
    expect(location.search).toBe(route);
  });

  it("with keepPage and a fallback, keeps page and reads the fallback when absent", async () => {
    const user = userEvent.setup();
    const LayoutProbe = () => {
      const [color, setColor] = useUrlParam<Color>("color", "red", isColor, {
        keepPage: true,
        fallback: "blue",
      });
      return (
        <>
          <p>{color}</p>
          <button onClick={() => setColor("red")}>red</button>
        </>
      );
    };
    renderWithProviders(<LayoutProbe />, { route: "/?page=3" });
    expect(screen.getByRole("paragraph")).toHaveTextContent("blue");
    cleanup();

    // The default is still written as an absent param, and page survives.
    const { location } = renderWithProviders(<LayoutProbe />, {
      route: "/?color=blue&page=3",
    });
    await user.click(screen.getByRole("button", { name: "red" }));
    expect(location.search).toBe("?page=3");
  });
});
