/**
 * src/hooks/useListStatusMutations.ts
 *
 * What picking a status does to a list slot: picking the already-active
 * status removes the entry (the picker's checkmark acts as a toggle),
 * otherwise add vs. update depends on whether an entry already exists. Takes
 * the entry rather than fetching it, so a surface that already has the whole
 * list loaded (the calendar) needn't ask again per row; `useListStatusEntry`
 * adds the fetch and the picker state for those that don't.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AnimeStatus } from "../types/database.types";

export interface ListStatusEntryLike {
  id: string;
  status: AnimeStatus;
}

/** How one list slot is written. */
export interface ListStatusWrites<TEntry extends ListStatusEntryLike> {
  addEntry: (status: AnimeStatus) => Promise<unknown>;
  /** Receives the whole entry, not just its id, so callers that need more of
   * it (which table it came from, say) don't have to re-fetch or close over
   * the hook's own return value. */
  updateEntry: (entry: TEntry, status: AnimeStatus) => Promise<unknown>;
  /** Called when the user picks the already-active status, to remove it. */
  removeEntry: (entry: TEntry) => Promise<unknown>;
  /** Caller-owned query keys to invalidate after an add/update/remove, failed
   * ones included. */
  invalidateKeys: readonly (readonly unknown[])[];
  /**
   * Called after a status is successfully added or changed, with the status
   * applied and the one it replaced (null when there was no entry). Lets a
   * caller react to a specific transition — offering to sweep a franchise's
   * seasons when it *becomes* completed, say — without this hook knowing
   * anything about franchises. Not called on removal.
   */
  onApplied?: (applied: {
    status: AnimeStatus;
    previousStatus: AnimeStatus | null;
  }) => void;
}

/** A picked status, and the entry it replaces (null when adding). */
interface Selection<TEntry> {
  status: AnimeStatus;
  previous: TEntry | null;
}

interface UseListStatusMutationsParams<
  TEntry extends ListStatusEntryLike,
> extends ListStatusWrites<TEntry> {
  entry: TEntry | null | undefined;
  /** Called once any write has landed, removals included. */
  onSettled?: () => void;
}

export const useListStatusMutations = <TEntry extends ListStatusEntryLike>({
  entry,
  addEntry,
  updateEntry,
  removeEntry,
  invalidateKeys,
  onApplied,
  onSettled,
}: UseListStatusMutationsParams<TEntry>) => {
  const queryClient = useQueryClient();

  const refresh = () =>
    Promise.all(
      invalidateKeys.map((key) =>
        queryClient.invalidateQueries({ queryKey: key })
      )
    );

  const mutation = useMutation({
    mutationFn: ({ status, previous }: Selection<TEntry>): Promise<unknown> => {
      if (!previous) return addEntry(status);
      return previous.status === status
        ? removeEntry(previous)
        : updateEntry(previous, status);
    },
    onSuccess: (_data, { status, previous }) => {
      onSettled?.();
      if (previous?.status !== status) {
        onApplied?.({ status, previousStatus: previous?.status ?? null });
      }
      // Returned so the mutation stays pending until the refetched data is
      // in: its caller never shows the old status as if nothing happened.
      return refresh();
    },
    // A write can fail half way (the row saved, its feed post not). Without
    // the real state, trying again would repeat the half that worked.
    onError: refresh,
  });

  /** The status the last pick was meant to leave; undefined for none. */
  const intended =
    mutation.variables?.previous?.status === mutation.variables?.status
      ? undefined
      : mutation.variables?.status;

  return {
    handleStatusSelect: (status: AnimeStatus) =>
      mutation.mutate({ status, previous: entry ?? null }),
    isMutating: mutation.isPending,
    /** Whether the last selection failed to save. Goes by the entry as it now
     * is: one that saved before a later step failed isn't worth a retry, and
     * picking it again would remove it. */
    failed: mutation.isError && entry?.status !== intended,
  };
};
