/**
 * src/components/FeedSideCard.tsx
 *
 * One card in the column beside FeaturedEntry on the activity feed: a small
 * heading over one line of text, with a visual on the right. The whole card is
 * a link. Every card in the column goes through this, which is what keeps them
 * the same height.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn, focusRing } from "../styles/tokens";

interface FeedSideCardProps {
  to: string;
  eyebrow: string;
  title: ReactNode;
  /** `accent` is the rose call to action. */
  tone?: "default" | "accent";
  /** The visual on the right. */
  children?: ReactNode;
}

export const FeedSideCard = ({
  to,
  eyebrow,
  title,
  tone = "default",
  children,
}: FeedSideCardProps) => (
  <Link
    to={to}
    className={cn(
      "group flex min-h-20 items-center justify-between gap-3 rounded-md border px-5 py-3 transition-colors sm:px-6",
      focusRing,
      tone === "accent"
        ? "border-transparent bg-rose-400 text-neutral-950 hover:bg-rose-300"
        : "border-neutral-800 bg-neutral-950 text-neutral-100 hover:border-rose-400/50 hover:bg-neutral-900"
    )}
  >
    <span className="min-w-0">
      <span
        className={cn(
          "block text-xs font-semibold tracking-widest uppercase",
          tone === "accent" ? "text-neutral-800" : "text-neutral-500"
        )}
      >
        {eyebrow}
      </span>
      {/* The column is at its narrowest just above `lg`. */}
      <span className="mt-1 block text-lg leading-6 font-semibold tracking-tight lg:max-xl:text-base">
        {title}
      </span>
    </span>
    {children}
  </Link>
);
