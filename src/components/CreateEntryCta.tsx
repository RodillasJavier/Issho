/**
 * src/components/CreateEntryCta.tsx
 *
 * Rose call-to-action card linking to the entry composer, last in the feed's
 * side column (signed-in users only).
 */
import { Plus } from "lucide-react";
import { FeedSideCard } from "./FeedSideCard";

export const CreateEntryCta = () => (
  <FeedSideCard
    to="/entry/create"
    eyebrow="Your journal"
    title="Create new entry"
    tone="accent"
  >
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-950/10 transition-transform group-hover:scale-105">
      <Plus aria-hidden className="size-5" />
    </span>
  </FeedSideCard>
);
