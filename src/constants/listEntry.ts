/**
 * src/constants/listEntry.ts
 *
 * Copy that differs between the two list levels. The components themselves
 * are shared; only the words change, so they live here rather than in a
 * second copy of each component.
 */
import type { MediaType } from "../types/database.types";
import type { ListEntryKind } from "../types/listEntry";

/** Shared by the Create composer and the list edit modal's review textareas. */
export const REVIEW_MAX = 2000;

/** Every score a rating can take, lowest first. */
export const RATING_SCALE = Array.from({ length: 10 }, (_, i) => i + 1);

/**
 * Shape/sizing shared by the app's two "current list status" buttons —
 * ListStatusButton (detail pages) and SearchResultCard (search results).
 * Kept here as one source of truth rather than a literal copied into both
 * files, so they can't drift apart the way the comments in each used to just
 * promise they wouldn't. Callers layer color on top via STATUS_COLORS or
 * addButtonClassName below; cursor is intentionally left out (added per
 * usage) since the loading state pairs this with `cursor-default`.
 */
export const LIST_STATUS_BUTTON_BASE_CLASSNAME =
  "inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400";

interface ListEntryCopy {
  modalEyebrow: string;
  modalSubtitle: string;
  statusHeading: string;
  ratingHint: string;
  notesHeading: string;
  notesPlaceholder: string;
  removeLabel: string;
  removeConfirmText: string;
  addButtonLabel: string;
  noReviewText: string;
  /** Prefix on the detail-page status button, e.g. "Series: Watching". */
  statusPrefix: string;
  /** Link to the season or series page, e.g. on the entry page's show card. */
  viewLabel: string;
  /** Detail-page "add" button fill — filled for anime, outlined for a
   * series. Layered onto LIST_STATUS_BUTTON_BASE_CLASSNAME above, which
   * owns shape/sizing (both this and STATUS_COLORS only ever set color). */
  addButtonClassName: string;
}

const LIST_ENTRY_COPY: Record<ListEntryKind, ListEntryCopy> = {
  anime: {
    modalEyebrow: "Edit entry",
    modalSubtitle: "Update where you are, your score, and your thoughts.",
    statusHeading: "Where are you?",
    ratingHint: "Tap a score. You can still save without one.",
    notesHeading: "Your thoughts",
    notesPlaceholder:
      "A first impression, a final verdict, or just a moment you loved...",
    removeLabel: "Remove from list",
    removeConfirmText: "Remove this anime from your list?",
    addButtonLabel: "Add to list",
    noReviewText: "No review added.",
    statusPrefix: "",
    viewLabel: "View show",
    addButtonClassName: "bg-rose-500 text-white hover:bg-rose-600",
  },
  franchise: {
    modalEyebrow: "Edit series",
    modalSubtitle:
      "This covers the series as a whole — seasons keep their own status.",
    statusHeading: "Where are you in the series?",
    ratingHint: "Tap a score for the series. You can still save without one.",
    notesHeading: "Your thoughts on the series",
    notesPlaceholder: "Your thoughts on the series as a whole...",
    removeLabel: "Remove series",
    removeConfirmText: "Remove this series from your list?",
    addButtonLabel: "Track whole series",
    noReviewText: "No series review added.",
    statusPrefix: "Series: ",
    viewLabel: "View series",
    addButtonClassName:
      "border border-rose-500/50 bg-neutral-800 text-white hover:bg-neutral-700",
  },
};

// The few lines of the per-title copy that name the medium. Series-level
// entries are anime only (manga is flat), so they have no manga wording.
const MANGA_ENTRY_COPY: Partial<ListEntryCopy> = {
  removeConfirmText: "Remove this manga from your list?",
  viewLabel: "View manga",
};

/**
 * The copy for one list level on one of the two sites.
 * @param kind per-title ("anime") or series-level ("franchise") entry
 * @param media the medium of the title; ignored for series entries
 * @returns the wording every list surface shares
 */
export const listEntryCopy = (
  kind: ListEntryKind,
  media: MediaType
): ListEntryCopy =>
  kind === "anime" && media === "manga"
    ? { ...LIST_ENTRY_COPY.anime, ...MANGA_ENTRY_COPY }
    : LIST_ENTRY_COPY[kind];

/** Button styling shared by RatingStep and the HelpMeRate flow it swaps in. */
export const HELP_ME_RATE_BUTTON =
  "cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-40";
export const HELP_ME_RATE_TEXT_BUTTON = `inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded text-sm text-zinc-400 hover:text-zinc-100 ${HELP_ME_RATE_BUTTON}`;

/** Copy for the comparison-based rating helper, the same at both levels. */
export const HELP_ME_RATE_COPY = {
  button: "Help me rate",
  /** @param noun what the site tracks: "anime" or "manga" */
  disabledHint: (noun: string) =>
    `Help me rate compares this to ${noun} you've already scored. Rate at least 3, with two different scores, to turn it on.`,
  hiddenRating: "Your rating is hidden until the end",
  /** Tells a series apart from a season of it that has the same title. */
  wholeSeries: "Whole series",
  genreTags: { similar: "Similar genre", different: "Different genre" },
  answers: {
    more: "Liked it more",
    same: "About the same",
    less: "Liked it less",
  },
  /** How each answer reads back in the result's list of comparisons. */
  answered: { more: "More than", same: "Same as", less: "Less than" },
  skip: "Can't compare these — show another",
  noResult:
    "Not enough to go on, since every comparison was skipped. Pick a score yourself, or try again.",
} as const;
