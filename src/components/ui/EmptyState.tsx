/**
 * src/components/ui/EmptyState.tsx
 *
 * Dashed panel standing in for a list with nothing in it: what's missing,
 * what to do about it, and optionally a link or button to do it.
 */
import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  hint: string;
  children?: ReactNode;
}

export const EmptyState = ({ title, hint, children }: EmptyStateProps) => (
  <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950 px-5 py-16 text-center">
    <p className="text-sm font-semibold text-zinc-200">{title}</p>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
      {hint}
    </p>
    {children}
  </div>
);
