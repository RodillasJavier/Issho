/**
 * src/components/RatingPicker.test.tsx
 *
 * The picker speaks canonical scores whatever scale it draws. What regresses
 * quietly: a value on the wrong scale, a rating rounded by a form nobody
 * touched, and the default scale flashing before the viewer's own loads.
 */
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import type { Profile, RatingScale } from "../types/database.types";
import { RatingPicker } from "./RatingPicker";
import { ScoreText } from "./ScoreText";

vi.mock("../supabase-client", () => ({ default: {} }));

let loadProfile: () => Promise<Profile>;
vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: () => loadProfile(),
}));

const onChange = vi.fn();

const Harness = ({ initial }: { initial: number | null }) => {
  const [score, setScore] = useState(initial);
  return (
    <RatingPicker
      value={score}
      onChange={(next) => {
        onChange(next);
        setScore(next);
      }}
      hint="hint"
    />
  );
};

const renderPicker = (scale: RatingScale, initial: number | null) => {
  loadProfile = async () => ({ rating_scale: scale }) as Profile;
  renderWithProviders(<Harness initial={initial} />, {
    auth: { user: testUser() },
  });
  return userEvent.setup();
};

beforeEach(() => {
  onChange.mockReset();
  // jsdom has no pointer capture, and lays nothing out: give the star row a
  // width, so a pointer position means something.
  Element.prototype.setPointerCapture = () => {};
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    right: 300,
    width: 300,
  } as DOMRect);
});

describe("10 point", () => {
  it("reports canonical scores and clears on a second tap", async () => {
    const user = renderPicker("point_10", null);
    const nine = await screen.findByRole("button", {
      name: "Rate 9 out of 10",
    });

    await user.click(nine);
    expect(onChange).toHaveBeenLastCalledWith(90);
    await user.click(nine);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("shows a finer score on its nearest button without changing it", async () => {
    renderPicker("point_10", 87);
    expect(
      await screen.findByRole("button", { name: "Rate 9 out of 10" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("5 stars", () => {
  const stars = () => screen.findByRole("slider", { name: "Rating in stars" });
  const tapAt = (row: HTMLElement, clientX: number) => {
    fireEvent.pointerDown(row, { clientX, button: 0 });
    fireEvent.pointerUp(row, { clientX });
  };

  it("gives a half for the left of a star, a whole for the right", async () => {
    renderPicker("stars_5", null);
    const row = await stars();
    tapAt(row, 75); // left half of star 2
    expect(onChange).toHaveBeenLastCalledWith(30);
    tapAt(row, 110); // right half of star 2
    expect(onChange).toHaveBeenLastCalledWith(40);
  });

  it("clears when the current rating is tapped again", async () => {
    renderPicker("stars_5", 40);
    tapAt(await stars(), 110);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("commits a drag on release, even back where it began", async () => {
    renderPicker("stars_5", 40);
    const row = await stars();
    fireEvent.pointerDown(row, { clientX: 110, button: 0 });
    fireEvent.pointerMove(row, { clientX: 290 });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(row, { clientX: 110 });
    fireEvent.pointerUp(row, { clientX: 110 });
    expect(onChange).toHaveBeenLastCalledWith(40);
  });

  it("keeps the rating when a drag ends on it from elsewhere", async () => {
    renderPicker("stars_5", 40);
    const row = await stars();
    fireEvent.pointerDown(row, { clientX: 75, button: 0 });
    fireEvent.pointerMove(row, { clientX: 110 });
    fireEvent.pointerUp(row, { clientX: 110 });
    expect(onChange.mock.calls).toEqual([[40]]);
  });

  it("moves in half stars from the keyboard", async () => {
    const user = renderPicker("stars_5", 90);
    const row = await stars();
    expect(row).toHaveAttribute("aria-valuetext", "4.5 out of 5 stars");
    row.focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith(100);
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith(100);
    await user.keyboard("{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe("10 point, decimal", () => {
  const field = () =>
    screen.findByRole("textbox", { name: "Rating out of 10" });

  it("takes a typed 9.8", async () => {
    const user = renderPicker("point_10_decimal", null);
    await user.type(await field(), "9.8");
    expect(onChange).toHaveBeenLastCalledWith(98);
  });

  it("puts the rating back when the text isn't one", async () => {
    const user = renderPicker("point_10_decimal", 87);
    await user.clear(await field());
    await user.type(await field(), "abc{Enter}");
    expect(await field()).toHaveValue("8.7");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("puts the rating back when a number turns into a typo", async () => {
    const user = renderPicker("point_10_decimal", 87);
    await user.clear(await field());
    await user.type(await field(), "1o{Enter}");
    expect(await field()).toHaveValue("8.7");
    expect(onChange).toHaveBeenLastCalledWith(87);
  });

  it("clears the rating when the field is left empty", async () => {
    const user = renderPicker("point_10_decimal", 87);
    await user.clear(await field());
    await user.tab();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("steps by a tenth and stops at the top", async () => {
    const user = renderPicker("point_10_decimal", 99);
    const raise = await screen.findByRole("button", { name: "Raise by 0.1" });
    await user.click(raise);
    await user.click(raise);
    expect(onChange.mock.calls).toEqual([[100], [100]]);
  });
});

describe("100 point", () => {
  it("sets a first rating when the resting thumb is tapped", async () => {
    const user = renderPicker("point_100", null);
    await user.click(await screen.findByRole("slider", { name: "Rating" }));
    expect(onChange).toHaveBeenLastCalledWith(50);
  });
});

describe("before the viewer's scale is known", () => {
  it("offers no input, rather than the default scale's", async () => {
    let answer!: (profile: Profile) => void;
    loadProfile = () => new Promise((resolve) => (answer = resolve));
    renderWithProviders(
      <>
        <Harness initial={87} />
        <ScoreText score={87} />
      </>,
      { auth: { user: testUser() } }
    );

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("9/10")).toHaveClass("invisible");

    await vi.waitFor(() => expect(answer).toBeDefined());
    answer({ rating_scale: "point_100" } as Profile);
    expect(await screen.findByText("87/100")).not.toHaveClass("invisible");
  });

  it("shows signed-out visitors the default scale straight away", () => {
    renderWithProviders(<ScoreText score={87} />);
    expect(screen.getByText("9/10")).not.toHaveClass("invisible");
  });
});
