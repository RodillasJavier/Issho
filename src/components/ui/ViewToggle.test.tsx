/**
 * src/components/ui/ViewToggle.test.tsx
 *
 * The toggle's accessible contract: a named group whose buttons keep their
 * names even where the visible labels are hidden (mobile), with the active
 * one marked pressed.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FEED_VIEWS } from "../../constants/feedView";
import { ViewToggle } from "./ViewToggle";

describe("ViewToggle", () => {
  it("names the group and each button, and marks the active one", () => {
    render(
      <ViewToggle
        options={FEED_VIEWS}
        value="list"
        onChange={() => {}}
        label="Feed view"
      />
    );

    expect(screen.getByRole("group", { name: "Feed view" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Cards" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("reports the clicked option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ViewToggle
        options={FEED_VIEWS}
        value="cards"
        onChange={onChange}
        label="Feed view"
      />
    );

    await user.click(screen.getByRole("button", { name: "List" }));
    expect(onChange).toHaveBeenCalledWith("list");
  });
});
