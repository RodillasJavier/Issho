/**
 * src/components/EntryPosterCard.test.tsx
 *
 * The poster card's wording: whose entry it is ("You", a username, or
 * "Anonymous" on the public feed), the hover sentence's verb agreeing with
 * that ("You are watching" / "mika is watching"), and which hover layer an
 * entry gets — its text as a quote, or the status sentence on a band.
 * None of this throws when it regresses; it just reads wrong.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { makeAnime } from "../test/factories";
import { EntryPosterCard } from "./EntryPosterCard";
import type { Entry, Profile, PublicEntry } from "../types/database.types";

vi.mock("../supabase-client", () => ({ default: {} }));
// The card reads the viewer's rating scale off their profile.
vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: () => Promise.resolve({ rating_scale: "point_10" }),
}));

const VIEWER_ID = "user-1";

const makeEntry = (overrides: Partial<Entry> = {}): Entry => ({
  id: "entry-1",
  created_at: "2026-01-01T00:00:00.000Z",
  content: null,
  anime_id: "anime-1",
  entry_type: "status_update",
  user_id: "friend-1",
  score_value: null,
  status_value: "watching",
  franchise_key: null,
  anime: makeAnime({ name: "Fool Night" }),
  profile: { username: "mika", avatar_url: null } as Profile,
  ...overrides,
});

/** A public-feed entry: the same row with the author stripped out. */
const toPublic = ({
  user_id: _user,
  profile: _profile,
  user_vote: _vote,
  ...rest
}: Entry): PublicEntry => rest;

const renderCard = (entry: Entry | PublicEntry, signedIn = true) =>
  renderWithProviders(<EntryPosterCard entry={entry} />, {
    auth: { user: signedIn ? testUser({ id: VIEWER_ID }) : null },
  });

describe("EntryPosterCard", () => {
  it("names a friend and conjugates the verb for them", () => {
    renderCard(makeEntry());

    expect(screen.getByText("mika")).toBeInTheDocument();
    expect(screen.getByText("mika is watching")).toBeInTheDocument();
    expect(screen.getByText("Watching")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/entry/entry-1");
  });

  it("calls the viewer's own entry 'You' and conjugates for them", () => {
    renderCard(makeEntry({ user_id: VIEWER_ID, status_value: "not_started" }));

    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("You plan to watch")).toBeInTheDocument();
    expect(screen.queryByText("mika")).not.toBeInTheDocument();
  });

  it("shows a public-feed entry as Anonymous", () => {
    renderCard(toPublic(makeEntry({ status_value: "completed" })), false);

    expect(screen.getByText("Anonymous")).toBeInTheDocument();
    expect(screen.getByText("Anonymous completed")).toBeInTheDocument();
    expect(screen.queryByText(/mika/)).not.toBeInTheDocument();
  });

  it("gives an entry with text the quote, not the status sentence", () => {
    renderCard(
      makeEntry({
        entry_type: "review",
        status_value: null,
        content: "Holds up on a rewatch.",
        score_value: 80,
      })
    );

    expect(screen.getByText("Holds up on a rewatch.")).toBeInTheDocument();
    expect(screen.queryByText(/^mika /)).not.toBeInTheDocument();
    // No status, so the type labels the bottom row; the rating sits beside it.
    expect(screen.getByText("Review")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
  });

  it("falls back to the entry type's verb when there is no status", () => {
    renderCard(
      makeEntry({ entry_type: "rating", status_value: null, score_value: 70 })
    );

    expect(screen.getByText("mika rated it")).toBeInTheDocument();
    expect(screen.getByText("Rating")).toBeInTheDocument();
  });

  it("headlines a series entry with the franchise title", () => {
    renderCard(
      makeEntry({
        franchise_key: 101,
        anime: makeAnime({
          name: "Test Series Season One",
          franchise_title: "Test Series",
        }),
      })
    );

    expect(screen.getByText("Test Series")).toBeInTheDocument();
    expect(
      screen.queryByText("Test Series Season One")
    ).not.toBeInTheDocument();
  });
});
