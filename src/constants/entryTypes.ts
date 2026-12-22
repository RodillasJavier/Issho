/**
 * src/utils/entryTypes.ts
 *
 * Utility functions and constants for entry types.
 */
import { formatRelativeTime } from "../utils/formatRelativeTime";
import type { EntryType } from "../types/database.types";

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  review: "Review",
  rating: "Rating (1-10)",
  status_update: "Status Update",
};

/** An entry named in passing, before its anime: "your review of Frieren". */
export const ENTRY_NOUN_PHRASES: Record<EntryType, string> = {
  review: "review of",
  rating: "rating of",
  status_update: "update on",
};

export const ENTRY_TYPE_PLACEHOLDERS: Record<EntryType, string> = {
  review: "Write your review here...",
  rating: "Enter a rating from 1 to 10",
  status_update: "Share your thoughts on this anime...",
};

/**
 * Get a user-friendly label for an entry type.
 * @param type The entry type.
 * @returns A string to be used as a label for the entry type.
 */
export const getEntryTypeLabel = (type: string): string => {
  switch (type) {
    case "review":
      return "Review";
    case "rating":
      return "Rating";
    case "status_update":
      return "Status Update";
    default:
      return type;
  }
};

/**
 * Get a verb phrase describing what a user did when posting an entry, for
 * use in a sentence like "{username} {phrase}".
 * @param type The entry type.
 * @returns A verb phrase, e.g. "shared a review".
 */
export const getEntryVerbPhrase = (type: string): string => {
  switch (type) {
    case "review":
      return "shared a review";
    case "rating":
      return "rated it";
    case "status_update":
      return "posted a status update";
    default:
      return "posted an update";
  }
};

export interface ReactionLabels {
  /** Visible prompt above the buttons. */
  prompt: string;
  /** Accessible name / tooltip for the up and down votes. */
  up: string;
  down: string;
  /** Whether the buttons show their label as text, or the thumb icon only. */
  showText: boolean;
}

/**
 * Wording for an entry's up/down votes. A review is an opinion you can agree
 * with; a status update or rating isn't, so those get plain thumbs. Shared by
 * the entry page and the feed cards so both describe a vote the same way.
 * @param type The entry type.
 * @returns The prompt and per-button labels.
 */
export const getReactionLabels = (type: string): ReactionLabels =>
  type === "review"
    ? {
        prompt: "Agree with this review?",
        up: "Agree",
        down: "Disagree",
        showText: true,
      }
    : { prompt: "React", up: "Like", down: "Dislike", showText: false };

/**
 * Format an entry as a short activity blurb, e.g. "shared a review · 42m ago".
 * @param entry The entry's type and timestamp.
 * @returns The formatted blurb.
 */
export const getEntryActivityLabel = (entry: {
  entry_type: string;
  created_at: string;
}): string =>
  `${getEntryVerbPhrase(entry.entry_type)} · ${formatRelativeTime(entry.created_at)}`;
