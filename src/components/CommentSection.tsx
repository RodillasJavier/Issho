/**
 * src/components/CommentSection.tsx
 *
 * Component for displaying and adding comments to an entry: heading with a
 * live count, a sort control, a composer card, the threaded comment list
 * (first few shown, expandable), and sign-in gating for anonymous viewers.
 *
 * The composer sits collapsed as a one-line field and expands (taller box,
 * spoiler hint, Post button) only while focused or holding a draft, so an
 * entry page with no comments doesn't open on an empty text box.
 */
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Send } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CommentItem } from "./CommentItem";
import { CommentSortTabs } from "./CommentSortTabs";
import { UserAvatar } from "./UserAvatar";
import { Button } from "./ui/Button";
import { getProfileById } from "../services/supabase/profiles";
import {
  commentsQueryKey,
  fetchComments,
  postComment,
} from "../services/supabase/comments";
import {
  entriesQueryKey,
  incrementEntryCommentCount,
} from "../services/supabase/entries";
import { buildCommentTree, sortComments } from "../utils/comments";
import type { CommentSort } from "../constants/commentSort";
import { cn, control } from "../styles/tokens";
import type { Entry } from "../types/database.types";

// #region Types
import type { Comment } from "../types/database.types";

interface CommentSectionProps {
  entryId: string;
  /** Aggregated count from the entry fetch, shown only when signed out —
   * the comment list itself stays gated (comments carry author identity),
   * but the count alone isn't identifying, so it need not default to 0. */
  commentCount?: number;
}

const VISIBLE_ROOT_COMMENTS = 3;
// #endregion Types

export const CommentSection = ({
  entryId,
  commentCount,
}: CommentSectionProps) => {
  const [newCommentText, setNewCommentText] = useState<string>("");
  const [showAll, setShowAll] = useState<boolean>(false);
  const [sort, setSort] = useState<CommentSort>("top");
  const [composerFocused, setComposerFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const {
    data: comments,
    isLoading,
    error,
  } = useQuery<Comment[], Error>({
    queryKey: commentsQueryKey(entryId, user?.id),
    queryFn: () => fetchComments(entryId),
    // Comments carry their author's identity, so logged-out visitors don't
    // get them at all — RLS would return an empty list regardless, and not
    // asking keeps the anonymous entry view genuinely anonymous.
    enabled: !!user,
  });

  // Own profile for the composer avatar
  const { data: ownProfile } = useQuery({
    queryKey: ["profileById", user?.id],
    queryFn: () => getProfileById(user!.id),
    enabled: !!user,
  });

  const { mutate, isPending, isError } = useMutation({
    mutationFn: (content: string) => postComment(entryId, user?.id, content),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: commentsQueryKey(entryId, user?.id),
      });

      // Keep the cached feed list's comment count in sync so navigating
      // back shows the up-to-date number instead of the stale initial fetch.
      queryClient.setQueryData<Entry[]>(entriesQueryKey(user?.id), (old) =>
        incrementEntryCommentCount(old, entryId)
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); // Prevent page reload

    if (!newCommentText.trim()) {
      return;
    }

    // Clear only once the post lands, so a failed post keeps the draft (and
    // the expanded composer) for a retry — and only if the box still holds
    // what was sent, so anything typed while it was posting survives.
    const posted = newCommentText.trim();
    mutate(posted, {
      onSuccess: () => {
        if (textareaRef.current?.value.trim() !== posted) return;
        setNewCommentText("");
        // Collapses the composer via the textarea's onBlur.
        textareaRef.current.blur();
      },
    });
  };

  const composerExpanded = composerFocused || newCommentText.trim() !== "";

  // Memoized so typing in the composer (which re-renders this component on
  // every keystroke via newCommentText state) doesn't re-walk and re-sort
  // the whole tree — only an actual comments/sort change should pay for it.
  const commentTree = useMemo(
    () => sortComments(buildCommentTree(comments ?? []), sort),
    [comments, sort]
  );

  if (isLoading) {
    return <div>Loading comments...</div>;
  }

  if (error) {
    console.error(error);
    return <div>Error loading comments: {error.message}</div>;
  }

  const visibleComments = showAll
    ? commentTree
    : commentTree.slice(0, VISIBLE_ROOT_COMMENTS);
  const hiddenCount = commentTree.length - visibleComments.length;

  return (
    <div>
      {/* Heading */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 640 640"
            fill="currentColor"
            className="w-4 text-rose-400"
          >
            <path d="M576 304C576 436.5 461.4 544 320 544C282.9 544 247.7 536.6 215.9 523.3L97.5 574.1C88.1 578.1 77.3 575.8 70.4 568.3C63.5 560.8 62 549.8 66.8 540.8L115.6 448.6C83.2 408.3 64 358.3 64 304C64 171.5 178.6 64 320 64C461.4 64 576 171.5 576 304z" />
          </svg>
          <h2 className="text-xl font-semibold text-content">Comments</h2>
          <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-xs text-content-muted">
            {user ? (comments?.length ?? 0) : (commentCount ?? 0)}
          </span>
        </div>

        {user && commentTree.length > 0 && (
          <CommentSortTabs value={sort} onChange={setSort} />
        )}
      </div>

      {/* Composer */}
      {user ? (
        <form
          onSubmit={handleSubmit}
          className={`rounded-xl border bg-surface transition-colors ${
            composerExpanded
              ? "border-accent-line/50 p-4 ring-1 ring-accent-line/20"
              : "border-line px-3 py-2.5 hover:border-line-strong"
          }`}
        >
          <div
            className={`flex gap-3 ${composerExpanded ? "items-start" : "items-center"}`}
          >
            <UserAvatar
              username={ownProfile?.username ?? "?"}
              avatarUrl={ownProfile?.avatar_url ?? null}
              size="sm"
              linkToProfile={false}
            />
            <div className="min-w-0 flex-1">
              <label className="sr-only" htmlFor="comment">
                Add a comment
              </label>
              <textarea
                id="comment"
                ref={textareaRef}
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                onFocus={() => setComposerFocused(true)}
                onBlur={() => setComposerFocused(false)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !newCommentText.trim()) {
                    e.currentTarget.blur();
                  }
                }}
                rows={composerExpanded ? 3 : 1}
                placeholder="Add a comment…"
                className={`block w-full bg-transparent text-sm leading-6 text-content outline-none placeholder:text-content-faint ${
                  composerExpanded
                    ? "min-h-22 resize-y py-1"
                    : "resize-none py-1.5"
                }`}
              />
            </div>
          </div>

          {composerExpanded && (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line-subtle pt-3 pl-11">
              <p className="text-xs text-content-subtle">
                Be kind and keep spoilers tagged.
              </p>
              <Button
                type="submit"
                icon={Send}
                iconPosition="trailing"
                loading={isPending}
                // Keep focus (and so the expanded composer) on mousedown, so
                // the click lands on the button instead of collapsing it away.
                onMouseDown={(e) => e.preventDefault()}
                disabled={!newCommentText.trim()}
                className="shrink-0"
              >
                Post comment
              </Button>
            </div>
          )}

          {isError && (
            <p className="mt-2 text-sm text-danger">Error posting comment.</p>
          )}
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-5 py-4">
          <p className="text-sm text-content-muted">
            Sign in to read and join the conversation.
          </p>
          <Link
            to="/signin"
            className={cn(
              control.base,
              control.size.md,
              control.variant.primary
            )}
          >
            Sign in
          </Link>
        </div>
      )}

      {/* Comments Display Section */}
      <div className="mt-6 space-y-3">
        {visibleComments.map((comment) => {
          return (
            <CommentItem
              key={comment.id}
              comment={comment}
              entryId={entryId}
              depth={0}
            />
          );
        })}
      </div>

      {(hiddenCount > 0 || showAll) && (
        <button
          onClick={() => setShowAll((prev) => !prev)}
          className="mt-5 flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-white cursor-pointer"
        >
          {showAll
            ? "Show fewer comments"
            : `View all comments (${commentTree.length})`}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className={`w-4 transition-transform ${showAll ? "rotate-180" : ""}`}
          >
            <path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6-1.41-1.41z" />
          </svg>
        </button>
      )}
    </div>
  );
};
