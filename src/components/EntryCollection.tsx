/**
 * src/components/EntryCollection.tsx
 *
 * The feed section both feeds (EntryList, PublicFeed) share: a header with
 * the entry count and the cards/list toggle, and one page of entries in the
 * chosen layout — poster cards or rows — so the layouts only exist here.
 */
import type { ReactNode } from "react";
import {
  FEED_VIEW_LAYOUT,
  FEED_VIEWS,
  type FeedView,
} from "../constants/feedView";
import type { Entry, PublicEntry } from "../types/database.types";
import { EntryFeedRow } from "./EntryFeedRow";
import { EntryPosterCard } from "./EntryPosterCard";
import { ViewToggle } from "./ui/ViewToggle";

interface FeedSectionHeaderProps {
  title: string;
  count: number;
  view: FeedView;
  onViewChange: (view: FeedView) => void;
  /** Extra controls after the toggle (EntryList's top pagination). */
  children?: ReactNode;
}

export const FeedSectionHeader = ({
  title,
  count,
  view,
  onViewChange,
  children,
}: FeedSectionHeaderProps) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <h3 className="text-sm font-semibold uppercase tracking-wider text-neutral-300">
      {title}{" "}
      <span className="font-mono font-normal tracking-normal text-neutral-500">
        ({count})
      </span>
    </h3>
    <div className="flex flex-wrap items-center gap-3">
      <ViewToggle
        options={FEED_VIEWS}
        value={view}
        onChange={onViewChange}
        label="Feed view"
      />
      {children}
    </div>
  </div>
);

interface EntryCollectionProps {
  entries: (Entry | PublicEntry)[];
  view: FeedView;
}

export const EntryCollection = ({ entries, view }: EntryCollectionProps) => (
  <div className={FEED_VIEW_LAYOUT[view]}>
    {entries.map((entry) =>
      view === "list" ? (
        <EntryFeedRow key={entry.id} entry={entry} />
      ) : (
        <EntryPosterCard key={entry.id} entry={entry} />
      )
    )}
  </div>
);
