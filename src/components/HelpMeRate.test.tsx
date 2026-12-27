/**
 * src/components/HelpMeRate.test.tsx
 *
 * The flow as the two rating surfaces mount it: through RatingStep, over the
 * user's real list shape, answered by clicking.
 */
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import type { QueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import {
  makeAnime,
  makeAnimeListEntry,
  makeFranchiseListEntry,
} from "../test/factories";
import {
  fetchUserListEntries,
  userListQueryKey,
} from "../services/supabase/userLists";
import {
  fetchFranchiseGenres,
  fetchFranchises,
} from "../services/supabase/franchises";
import type { Profile, RatingScale } from "../types/database.types";
import { profileQueryKey } from "../services/supabase/profiles";
import type { ListEntry } from "../types/listEntry";
import type { RateTarget } from "../utils/helpMeRate";
import { RatingStep } from "./RatingStep";

vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/userLists", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/userLists")>()),
  fetchUserListEntries: vi.fn(),
}));

vi.mock("../services/supabase/franchises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/franchises")>()),
  fetchFranchises: vi.fn(),
  fetchFranchiseGenres: vi.fn(),
}));

let scale: RatingScale;
vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: async () => ({ rating_scale: scale }) as Profile,
}));

const FRANCHISE_KEY = 77;

const show = (
  name: string,
  points: number,
  genres = "Action",
  franchiseKey: number | null = null
): ListEntry => {
  const anime = makeAnime({ name, genres, franchise_key: franchiseKey });
  return makeAnimeListEntry({ anime_id: anime.id, anime, score: points * 10 });
};

const target: RateTarget = {
  target: { kind: "anime", anime_id: "frieren-2" },
  franchiseKey: FRANCHISE_KEY,
  media: "anime",
  title: "Frieren",
  genres: ["Action"],
};

let queryClient: QueryClient;
const saved = vi.fn();
const submitted = vi.fn();

const Harness = ({
  initial = null,
  rateTarget = target,
}: {
  initial?: number | null;
  rateTarget?: RateTarget;
}) => {
  const [rating, setRating] = useState<number | null>(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted();
      }}
    >
      <RatingStep
        value={rating}
        onChange={(next) => {
          saved(next);
          setRating(next);
        }}
        hint="Tap a score."
        headingLevel="h3"
        rateTarget={rateTarget}
      />
    </form>
  );
};

const setup = (
  entries: ListEntry[],
  props: React.ComponentProps<typeof Harness> = {},
  signedIn = true
) => {
  vi.mocked(fetchUserListEntries).mockResolvedValue(entries);
  vi.mocked(fetchFranchises).mockResolvedValue([]);
  ({ queryClient } = renderWithProviders(<Harness {...props} />, {
    auth: { user: signedIn ? testUser() : null },
  }));
  return userEvent.setup();
};

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const start = async (user: ReturnType<typeof userEvent.setup>) => {
  await waitFor(() => expect(button("Help me rate")).toBeEnabled());
  await user.click(button("Help me rate"));
};

/** Answers every question from what the user "really" thinks. */
const answerAll = async (
  user: ReturnType<typeof userEvent.setup>,
  ratings: Record<string, number>,
  answer: (rating: number) => string
) => {
  const asked: string[] = [];
  while (screen.queryByText(/^Comparison \d/)) {
    const title = Object.keys(ratings).find((name) => screen.queryByText(name));
    if (!title) throw new Error("asked about something not in the list");
    asked.push(title);
    await user.click(button(answer(ratings[title])));
  }
  return asked;
};

const LIST = { Six: 6, Seven: 7, Eight: 8, Nine: 9 };
const listEntries = () =>
  Object.entries(LIST).map(([name, rating]) =>
    show(name, rating, name === "Eight" ? "Romance" : "Action")
  );

beforeEach(() => {
  scale = "point_10";
  saved.mockClear();
  submitted.mockClear();
});

describe("Help me rate", () => {
  it("walks to a single score and fills the picker with it", async () => {
    const user = setup(listEntries());
    await start(user);

    expect(screen.getByText("Comparison 1 of up to 5")).toBeInTheDocument();
    expect(screen.queryByText("/10")).not.toBeInTheDocument();
    expect(screen.queryByText("Help me rate")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Did you like/ })).toHaveFocus();

    const asked = await answerAll(user, LIST, (rating) =>
      rating < 7
        ? "Liked it more"
        : rating > 7
          ? "Liked it less"
          : "About the same"
    );
    expect(asked.length).toBeGreaterThanOrEqual(3);

    // Every comparison is read back with its score now revealed.
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(asked.length);
    asked.forEach((title, i) => {
      expect(rows[i]).toHaveTextContent(title);
      expect(rows[i]).toHaveTextContent(
        `${LIST[title as keyof typeof LIST]}/10`
      );
    });
    expect(screen.getByRole("heading", { name: "7/10" })).toHaveFocus();
    expect(screen.getByText("Suggested score: 7 out of 10")).toHaveAttribute(
      "aria-live",
      "polite"
    );
    expect(saved).not.toHaveBeenCalled();

    await user.click(button("Use 7"));
    expect(saved.mock.calls).toEqual([[70]]);
    expect(button("Rate 7 out of 10")).toHaveAttribute("aria-pressed", "true");
    expect(button("Help me rate")).toHaveFocus();
    expect(submitted).not.toHaveBeenCalled();
  });

  it("offers both scores when it falls between two", async () => {
    const user = setup(listEntries());
    await start(user);
    await answerAll(user, LIST, (rating) =>
      rating <= 7 ? "Liked it more" : "Liked it less"
    );

    expect(
      screen.getByRole("heading", { name: "It's between a 7 and an 8" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/You liked it more than/, { selector: "p" })
    ).toHaveTextContent(
      "You liked it more than Seven (7) and less than Eight (8). Which feels closer?"
    );
    await user.click(button("Use 8 out of 10"));
    expect(saved.mock.calls).toEqual([[80]]);
  });

  it("suggests a decimal to someone who rates in decimals", async () => {
    scale = "point_10_decimal";
    const list = { Low: 7.4, High: 7.8, Top: 9.1 };
    const user = setup(
      Object.entries(list).map(([name, points]) => show(name, points))
    );
    await start(user);
    await answerAll(user, list, (points) =>
      points > 7.6 ? "Liked it less" : "Liked it more"
    );

    expect(screen.getByRole("heading", { name: "7.6/10" })).toBeInTheDocument();
    expect(
      screen.getByText("Suggested score: 7.6 out of 10")
    ).toBeInTheDocument();
    expect(screen.getByText("Low").closest("li")).toHaveTextContent("7.4/10");
    await user.click(button("Use 7.6"));
    expect(saved.mock.calls).toEqual([[76]]);
  });

  it("finishes on the scale it opened on if that changes midway", async () => {
    scale = "point_10_decimal";
    const list = { Low: 7.4, High: 7.8, Top: 9.1 };
    const user = setup(
      Object.entries(list).map(([name, points]) => show(name, points))
    );
    await start(user);
    act(() =>
      queryClient.setQueryData(profileQueryKey(testUser().id), {
        rating_scale: "point_10",
      })
    );
    await answerAll(user, list, (points) =>
      points > 7.6 ? "Liked it less" : "Liked it more"
    );
    await user.click(button("Use 8"));
    expect(saved.mock.calls).toEqual([[76]]);
  });

  it("asks and suggests in stars on the star scale", async () => {
    scale = "stars_5";
    const user = setup(listEntries());
    await start(user);
    await answerAll(user, LIST, (points) =>
      points <= 7 ? "Liked it more" : "Liked it less"
    );
    expect(
      screen.getByRole("heading", { name: "It's between a 3.5 and a 4" })
    ).toBeInTheDocument();
    await user.click(button("Use 3.5 out of 5"));
    expect(saved.mock.calls).toEqual([[70]]);
  });

  it("leaves the rating alone on cancel, before or after the result", async () => {
    const user = setup(listEntries(), { initial: 40 });
    await start(user);
    expect(
      screen.queryByRole("button", { name: "Clear" })
    ).not.toBeInTheDocument();
    await user.click(button("Liked it more"));
    await user.click(button("Cancel"));
    expect(button("Rate 4 out of 10")).toHaveAttribute("aria-pressed", "true");

    await start(user);
    expect(screen.getByText("Comparison 1 of up to 5")).toBeInTheDocument();
    await answerAll(user, LIST, () => "Liked it more");
    await user.click(button("Cancel"));
    expect(button("Rate 4 out of 10")).toHaveAttribute("aria-pressed", "true");
    expect(saved).not.toHaveBeenCalled();
  });

  it("starts over from the first comparison", async () => {
    const user = setup(listEntries());
    await start(user);
    await answerAll(user, LIST, () => "Liked it less");
    await user.click(button("Start over"));
    expect(screen.getByText("Comparison 1 of up to 5")).toBeInTheDocument();
  });

  it("tags each comparison by genre", async () => {
    const user = setup(listEntries());
    await start(user);
    const tags: Record<string, string> = {};
    while (screen.queryByText(/^Comparison \d/)) {
      const title = Object.keys(LIST).find((name) => screen.queryByText(name))!;
      tags[title] = screen.getByText(/(Similar|Different) genre/).textContent!;
      await user.click(button(LIST[title as "Six"] < 8 ? /more/ : /less/));
    }
    expect(tags.Eight).toBe("Different genre");
    expect(tags.Seven).toBe("Similar genre");
  });

  it("returns to the picker with a note when everything is skipped", async () => {
    const user = setup(listEntries(), { initial: 40 });
    await start(user);
    while (screen.queryByText(/^Comparison \d/)) {
      // Skipping isn't an answer, so the count never moves.
      expect(screen.getByText("Comparison 1 of up to 5")).toBeInTheDocument();
      await user.click(button(/Can't compare these/));
    }
    expect(screen.getByText(/Not enough to go on/)).toHaveFocus();
    expect(button("Rate 4 out of 10")).toHaveAttribute("aria-pressed", "true");

    await user.click(button("Try again"));
    expect(screen.getByText("Comparison 1 of up to 5")).toBeInTheDocument();
  });

  it("marks a series apart from its same-named season", async () => {
    const user = setup([
      show("Titan", 7, "Action", 10),
      makeFranchiseListEntry({ franchise_key: 10, score: 90 }),
      show("Five", 5),
    ]);
    await start(user);
    while (screen.queryByText(/^Comparison \d/)) {
      await user.click(button("Liked it more"));
    }
    const titans = screen
      .getAllByRole("listitem")
      .map((row) => row.textContent)
      .filter((text) => text?.includes("Titan"));
    expect(titans.sort()).toEqual([
      "More than Titan · Whole series9/10",
      "More than Titan7/10",
    ]);
  });

  it("tells the two apart when they are the two sides of a tie", async () => {
    const user = setup([
      show("Titan", 7, "Action", 10),
      makeFranchiseListEntry({ franchise_key: 10, score: 80 }),
      show("Five", 5),
    ]);
    await start(user);
    while (screen.queryByText(/^Comparison \d/)) {
      await user.click(
        button(
          screen.queryByText(/^Whole series/)
            ? "Liked it less"
            : "Liked it more"
        )
      );
    }
    expect(
      screen.getByText(/You liked it more than/, { selector: "p" })
    ).toHaveTextContent(
      "more than Titan (7) and less than Titan as a whole series (8)."
    );
  });

  it("keeps the answers so far when the list reloads", async () => {
    const user = setup(listEntries());
    await start(user);
    await user.click(button("Liked it more"));

    // A series tracked elsewhere arrives, and its metadata never loads.
    vi.mocked(fetchFranchises).mockReturnValue(new Promise(() => {}));
    vi.mocked(fetchFranchiseGenres).mockReturnValue(new Promise(() => {}));
    vi.mocked(fetchUserListEntries).mockResolvedValue([
      ...listEntries(),
      makeFranchiseListEntry({ franchise_key: 20, score: 50 }),
    ]);
    await act(() =>
      queryClient.invalidateQueries({
        queryKey: userListQueryKey(testUser().id),
      })
    );
    await waitFor(() => expect(fetchFranchises).toHaveBeenCalled());
    expect(screen.getByText("Comparison 2 of up to 5")).toBeInTheDocument();
  });

  it("says so when the score is only a rough guess", async () => {
    const user = setup([show("Five", 5), show("Seven", 7), show("Nine", 9)]);
    await start(user);
    await user.click(button("Liked it more"));
    while (screen.queryByText(/^Comparison \d/)) {
      await user.click(button(/Can't compare these/));
    }
    expect(screen.getByText(/rough guess/)).toHaveTextContent(
      "A rough guess, based on only 1 comparison"
    );
    expect(screen.getByText("Your 1 comparison")).toBeInTheDocument();
  });

  it("is disabled, and says why, without enough scores", async () => {
    setup([show("Five", 5), show("Seven", 7)]);
    const hint = await screen.findByText(/Rate at least 3/);
    expect(button("Help me rate")).toBeDisabled();
    expect(button("Help me rate")).toHaveAccessibleDescription(
      hint.textContent!
    );
  });

  it("never offers the target's own franchise", async () => {
    // Three scores, but one belongs to the target's own series.
    setup([
      show("Five", 5),
      show("Seven", 7),
      show("Frieren S1", 9, "Action", FRANCHISE_KEY),
    ]);
    await screen.findByText(/Rate at least 3/);
    expect(button("Help me rate")).toBeDisabled();
  });

  it("has no button when signed out", () => {
    setup(listEntries(), {}, false);
    expect(screen.queryByText("Help me rate")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("heading").closest("form")!).getAllByRole(
        "button"
      )
    ).toHaveLength(10);
  });
});
