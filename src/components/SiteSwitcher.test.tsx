/**
 * src/components/SiteSwitcher.test.tsx
 *
 * The wordmark's menu flips between the two sites. From a page that belongs
 * to one site (a title, a series, a post) it also goes home, so nobody is
 * left reading an anime page under the manga wordmark.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../test/renderWithProviders";
import { SiteSwitcher } from "./SiteSwitcher";

const open = () =>
  fireEvent.click(screen.getByRole("button", { name: /switch site/i }));

describe("SiteSwitcher", () => {
  it("shows the current site in the wordmark and marks it in the menu", () => {
    renderWithProviders(<SiteSwitcher />, { mediaMode: "manga" });

    expect(
      screen.getByRole("button", { name: "Issho manga. Switch site" })
    ).toHaveTextContent("Issho.manga");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    open();
    expect(
      screen.getByRole("menuitemradio", { name: /Issho\.manga/ })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: /Issho\.anime/ })
    ).toHaveAttribute("aria-checked", "false");
  });

  it("switches site and stays on a page that follows the mode", () => {
    const { setMediaMode, location } = renderWithProviders(<SiteSwitcher />, {
      route: "/search?q=berserk",
    });

    open();
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /Issho\.manga/ })
    );

    expect(setMediaMode).toHaveBeenCalledWith("manga");
    expect(location.pathname).toBe("/search");
    expect(location.search).toBe("?q=berserk");
  });

  it.each(["/anime/abc", "/series/42", "/entry/abc"])(
    "goes home when switching away from %s",
    (route) => {
      const { setMediaMode, location } = renderWithProviders(<SiteSwitcher />, {
        route,
      });

      open();
      fireEvent.click(
        screen.getByRole("menuitemradio", { name: /Issho\.manga/ })
      );

      expect(setMediaMode).toHaveBeenCalledWith("manga");
      expect(location.pathname).toBe("/");
    }
  );

  it("does nothing but close when the current site is picked again", () => {
    const { setMediaMode, location } = renderWithProviders(<SiteSwitcher />, {
      route: "/anime/abc",
    });

    open();
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /Issho\.anime/ })
    );

    expect(setMediaMode).not.toHaveBeenCalled();
    expect(location.pathname).toBe("/anime/abc");
  });

  it("closes on Escape", () => {
    renderWithProviders(<SiteSwitcher />);

    open();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.getByRole("button", { name: /switch site/i })
    ).toHaveAttribute("aria-expanded", "false");
  });
});
