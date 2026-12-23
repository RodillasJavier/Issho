/**
 * src/components/calendar/CalendarNotices.tsx
 *
 * The calendar's explanations for missing data: AniList slow or down, the
 * viewer's list not loading, a title that wouldn't open.
 */
import type { UseQueryResult } from "@tanstack/react-query";
import { Banner } from "../ui/Banner";
import { isRateLimited } from "../../api/anilistRetry";

interface CalendarNoticesProps {
  /** The view's AniList query. */
  query: Pick<
    UseQueryResult<unknown, Error>,
    "isPending" | "isLoadingError" | "failureReason" | "error" | "refetch"
  >;
  matches: { failed: boolean; retry: () => void };
  openError: string | null;
}

export const CalendarNotices = ({
  query,
  matches,
  openError,
}: CalendarNoticesProps) => {
  const rateLimited = isRateLimited(query);

  return (
    <>
      {/* A failed background refresh leaves the last answer up, unremarked. */}
      {query.isLoadingError && (
        <Banner
          tone="warning"
          message={
            rateLimited
              ? "AniList is still catching its breath. Give it a minute."
              : "AniList isn't responding right now."
          }
          action={{ label: "Try again", onClick: () => void query.refetch() }}
        />
      )}
      {query.isPending && rateLimited && (
        <Banner
          tone="warning"
          message="AniList is catching its breath — this will load within a minute."
        />
      )}
      {matches.failed && (
        <Banner
          tone="warning"
          message="Your list didn't load, so statuses are missing."
          action={{ label: "Try again", onClick: matches.retry }}
        />
      )}
      {openError && <Banner message={openError} />}
    </>
  );
};
