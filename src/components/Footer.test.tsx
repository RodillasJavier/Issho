/**
 * src/components/Footer.test.tsx
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Footer } from "./Footer";

describe("Footer", () => {
  it("links to the GitHub repository in a new tab", () => {
    render(<Footer />);

    const link = screen.getByRole("link", { name: "GitHub" });

    expect(link.getAttribute("href")).toBe(
      "https://github.com/RodillasJavier/Issho"
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
});
