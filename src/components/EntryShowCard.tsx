/**
 * src/components/EntryShowCard.tsx
 *
 * The entry page's show card: cover, title, a format/year/episodes line, a
 * link to the season or series page, and (signed in, on someone else's entry)
 * the viewer's own list button — so the page doubles as a way to add the show.
 * Presentational; EntryDetail decides what goes in each slot.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { cn, surface, text } from "../styles/tokens";

// #region Types
interface EntryShowCardProps {
  title: string;
  coverUrl: string | null | undefined;
  /** e.g. "TV · 2022 · 12 eps" or "Series · 2013–2023 · 9 seasons". */
  meta: string | null;
  href: string;
  linkLabel: string;
  /** The viewer's list button, under a "Your list" label. */
  listControl?: ReactNode;
}
// #endregion Types

// #region Render
export const EntryShowCard = ({
  title,
  coverUrl,
  meta,
  href,
  linkLabel,
  listControl,
}: EntryShowCardProps) => (
  <section className={cn(surface.card, "p-5")}>
    <div className="flex gap-3.5">
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          className="h-24 w-17 shrink-0 rounded-md border border-line object-cover"
        />
      ) : (
        <div className="h-24 w-17 shrink-0 rounded-md border border-line bg-surface-sunken" />
      )}
      <div className="min-w-0">
        <p className="line-clamp-3 text-sm leading-snug font-semibold text-content">
          {title}
        </p>
        {meta && (
          <p className="mt-2 font-mono text-xs text-content-muted">{meta}</p>
        )}
      </div>
    </div>

    <Link
      to={href}
      className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent-line transition-colors hover:text-accent-text-hover"
    >
      {linkLabel}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>

    {listControl && (
      <div className="mt-4 border-t border-line-subtle pt-4">
        <p className={cn(text.label, "mb-2.5")}>Your list</p>
        {listControl}
      </div>
    )}
  </section>
);
// #endregion Render
