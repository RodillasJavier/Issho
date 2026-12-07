/**
 * src/hooks/useNavigationKey.test.tsx
 *
 * The key transient search UI closes on: it moves with pushes (the viewer
 * going somewhere), not with the current page replacing its own URL.
 */
import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { useNavigate } from "react-router";
import { renderWithProviders } from "../test/renderWithProviders";
import { useNavigationKey } from "./useNavigationKey";

const Probe = () => {
  const key = useNavigationKey();
  const navigate = useNavigate();
  return (
    <>
      <output>{key}</output>
      <button
        type="button"
        onClick={() => navigate("/?page=2", { replace: true })}
      >
        replace
      </button>
      <button type="button" onClick={() => navigate("/anime/1")}>
        push
      </button>
    </>
  );
};

const currentKey = () => screen.getByRole("status").textContent;

describe("useNavigationKey", () => {
  it("ignores the page rewriting its own URL, but moves on a push", async () => {
    renderWithProviders(<Probe />);
    const initial = currentKey();

    await act(async () => fireEvent.click(screen.getByText("replace")));
    expect(currentKey()).toBe(initial);

    await act(async () => fireEvent.click(screen.getByText("push")));
    expect(currentKey()).not.toBe(initial);
  });
});
