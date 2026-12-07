/**
 * src/components/CommentSection.test.tsx
 *
 * The composer stays a one-line field until it's needed: it expands (spoiler
 * hint + Post button) on focus or while it holds a draft, Escape on an empty
 * draft collapses it, and a successful post collapses it again. Signed-out
 * visitors get a sign-in prompt instead of a composer.
 */
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders, testUser } from "../test/renderWithProviders";
import { CommentSection } from "./CommentSection";

vi.mock("../supabase-client", () => ({ default: {} }));

const postComment = vi.fn(async () => undefined);

vi.mock("../services/supabase/comments", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/comments")>()),
  fetchComments: vi.fn(async () => []),
  postComment: (...args: unknown[]) => postComment(...(args as [])),
}));

vi.mock("../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/supabase/profiles")>()),
  getProfileById: vi.fn(async () => ({
    id: "user-1",
    username: "tester",
    bio: null,
    avatar_url: null,
    created_at: "2026-01-01T00:00:00.000Z",
  })),
}));

const renderSignedIn = async () => {
  renderWithProviders(<CommentSection entryId="entry-1" />, {
    auth: { user: testUser() },
  });
  return screen.findByLabelText("Add a comment");
};

const postButton = () =>
  screen.queryByRole("button", { name: /post comment/i });

describe("CommentSection composer", () => {
  it("starts collapsed: one row, no Post button", async () => {
    const field = await renderSignedIn();

    expect(field).toHaveAttribute("rows", "1");
    expect(postButton()).toBeNull();
  });

  it("expands on focus", async () => {
    const field = await renderSignedIn();

    fireEvent.focus(field);

    expect(field).toHaveAttribute("rows", "3");
    expect(postButton()).toBeInTheDocument();
    expect(
      screen.getByText("Be kind and keep spoilers tagged.")
    ).toBeInTheDocument();
  });

  it("stays expanded while it holds a draft, even after losing focus", async () => {
    const field = await renderSignedIn();

    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "Great take" } });
    fireEvent.blur(field);

    expect(postButton()).toBeInTheDocument();
  });

  it("collapses on Escape when the draft is empty", async () => {
    const field = await renderSignedIn();
    act(() => field.focus());
    expect(postButton()).toBeInTheDocument();

    fireEvent.keyDown(field, { key: "Escape" });

    expect(postButton()).toBeNull();
    expect(field).toHaveAttribute("rows", "1");
  });

  it("keeps a typed draft open on Escape", async () => {
    const field = await renderSignedIn();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "Half a thought" } });

    fireEvent.keyDown(field, { key: "Escape" });

    expect(postButton()).toBeInTheDocument();
  });

  it("collapses again after a post", async () => {
    const field = await renderSignedIn();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "Posting this" } });

    fireEvent.click(postButton()!);

    await waitFor(() => expect(field).toHaveValue(""));
    expect(postComment).toHaveBeenCalled();
    expect(postButton()).toBeNull();
  });

  it("keeps text typed while the post was in flight", async () => {
    let finishPost!: () => void;
    postComment.mockImplementationOnce(
      () =>
        new Promise<undefined>(
          (resolve) => (finishPost = () => resolve(undefined))
        )
    );
    const field = await renderSignedIn();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "First" } });
    fireEvent.click(postButton()!);
    await waitFor(() => expect(postComment).toHaveBeenCalled());

    fireEvent.change(field, { target: { value: "First, and a follow-up" } });
    await act(async () => finishPost());

    expect(field).toHaveValue("First, and a follow-up");
    expect(postButton()).toBeInTheDocument();
  });

  it("keeps the draft when the post fails", async () => {
    postComment.mockRejectedValueOnce(new Error("insert denied"));
    const field = await renderSignedIn();
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "Don't lose me" } });

    fireEvent.click(postButton()!);

    expect(
      await screen.findByText("Error posting comment.")
    ).toBeInTheDocument();
    expect(field).toHaveValue("Don't lose me");
    expect(postButton()).toBeInTheDocument();
  });
});

describe("CommentSection signed out", () => {
  it("shows a sign-in prompt instead of a composer", () => {
    renderWithProviders(<CommentSection entryId="entry-1" commentCount={2} />);

    expect(screen.queryByLabelText("Add a comment")).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin"
    );
  });
});
