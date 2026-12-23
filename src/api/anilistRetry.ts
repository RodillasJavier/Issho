/**
 * src/api/anilistRetry.ts
 *
 * How every AniList-backed query handles failure: wait out a rate limit for
 * as long as AniList asks (up to a minute, twice), retry anything else once.
 * Shared by the search and the calendar so they behave alike.
 */
import { AniListRateLimitError } from "../services/anilistApi";

const MAX_RATE_LIMIT_RETRIES = 2;
/** AniList's Retry-After defaults to a minute; never wait longer. */
const MAX_RETRY_DELAY_MS = 60_000;

/** Spread into a `useQuery`/`queryOptions` call. */
export const anilistRetryOptions = {
  retry: (failureCount: number, error: Error) =>
    error instanceof AniListRateLimitError
      ? failureCount < MAX_RATE_LIMIT_RETRIES
      : failureCount < 1,
  retryDelay: (_failureCount: number, error: Error) =>
    error instanceof AniListRateLimitError
      ? Math.min(error.retryAfterSec * 1000, MAX_RETRY_DELAY_MS)
      : 1000,
};

/** Whether a query is waiting out a rate limit, or gave up because of one. */
export const isRateLimited = (query: {
  failureReason: Error | null;
  error: Error | null;
}): boolean =>
  query.failureReason instanceof AniListRateLimitError ||
  query.error instanceof AniListRateLimitError;
