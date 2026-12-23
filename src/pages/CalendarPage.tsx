/**
 * src/pages/CalendarPage.tsx
 *
 * /calendar: this week's episodes (default) or a season's lineup, both from
 * AniList. The views mount only for a signed-in viewer, which is what keeps
 * signed-out visitors from ever querying AniList. Only anime airs, so the
 * page belongs to the anime site and pulls the site along with it.
 */
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useSyncMediaMode } from "../hooks/useMediaMode";
import { useUrlParam } from "../hooks/useUrlParam";
import { SeasonLineup } from "../components/calendar/SeasonLineup";
import { WeekSchedule } from "../components/calendar/WeekSchedule";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { ViewToggle } from "../components/ui/ViewToggle";
import { CALENDAR_VIEWS, isCalendarView } from "../constants/calendar";
import { cn, control, text } from "../styles/tokens";

export const CalendarPage = () => {
  const { user, initializing } = useAuth();
  const [view, setView] = useUrlParam("view", "week", isCalendarView);
  useSyncMediaMode("anime");

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className={text.eyebrow}>What's airing</p>
          <h1 className={cn(text.pageTitle, "mt-3")}>Calendar</h1>
          <p className={text.pageSubtitle}>
            New episodes this week, and everything in the season.
          </p>
        </div>
        {user && (
          <ViewToggle
            options={CALENDAR_VIEWS}
            value={view}
            onChange={setView}
            label="Calendar view"
          />
        )}
      </header>

      {initializing ? (
        <Skeleton className="h-96 w-full" />
      ) : !user ? (
        <EmptyState
          title="Sign in to see what's airing"
          hint="Follow this week's episodes in your own timezone, browse each season, and keep your list up to date as you go."
        >
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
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
            <Link
              to="/signup"
              className={cn(
                control.base,
                control.size.md,
                control.variant.secondary
              )}
            >
              Create an account
            </Link>
          </div>
        </EmptyState>
      ) : view === "season" ? (
        <SeasonLineup />
      ) : (
        <WeekSchedule />
      )}
    </div>
  );
};
