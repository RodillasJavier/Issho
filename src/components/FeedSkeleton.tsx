/**
 * src/components/FeedSkeleton.tsx
 *
 * Loading state shared by EntryList (signed-in) and PublicFeed (signed-out)
 * — shaped to roughly match FeaturedEntry + the entries below it in the
 * chosen layout, so there's no dramatic collapse-then-expand once entries
 * load.
 */
import { FEED_VIEW_LAYOUT, type FeedView } from "../constants/feedView";
import { Skeleton } from "./ui/Skeleton";

interface FeedSkeletonProps {
  /** How many FeedSideCards EntryList's signed-in layout has beside the
   * spotlight; PublicFeed has none. */
  sideCards?: number;
  view: FeedView;
}

export const FeedSkeleton = ({ sideCards = 0, view }: FeedSkeletonProps) => (
  <div className="flex flex-col gap-6">
    {sideCards > 0 ? (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.85fr)]">
        <Skeleton className="h-68 w-full" />
        <div className="grid auto-rows-fr gap-4">
          {Array.from({ length: sideCards }).map((_, index) => (
            <Skeleton key={index} className="h-full min-h-20 w-full" />
          ))}
        </div>
      </div>
    ) : (
      <Skeleton className="h-68 w-full" />
    )}

    <div className="flex items-center justify-between">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-9 w-40" />
    </div>

    <div className={FEED_VIEW_LAYOUT[view]}>
      {Array.from({ length: view === "list" ? 8 : 10 }).map((_, index) => (
        <Skeleton
          key={index}
          className={view === "list" ? "h-20 w-full" : "aspect-2/3 w-full"}
        />
      ))}
    </div>
  </div>
);
