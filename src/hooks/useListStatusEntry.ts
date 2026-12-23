/**
 * src/hooks/useListStatusEntry.ts
 *
 * Shared state machine behind AddToListButton/FranchiseListButton: fetch the
 * current entry, toggle a status-picker dropdown, and apply the selection.
 * What a selection does (add, update or remove) is `useListStatusMutations`,
 * which surfaces that already hold the entry use directly.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  useListStatusMutations,
  type ListStatusEntryLike,
  type ListStatusWrites,
} from "./useListStatusMutations";

export interface UseListStatusEntryParams<
  TEntry extends ListStatusEntryLike,
> extends ListStatusWrites<TEntry> {
  queryKey: readonly unknown[];
  getEntry: () => Promise<TEntry | null>;
  enabled: boolean;
}

export const useListStatusEntry = <TEntry extends ListStatusEntryLike>({
  queryKey,
  getEntry,
  enabled,
  ...writes
}: UseListStatusEntryParams<TEntry>) => {
  const [showStatusPicker, setShowStatusPicker] = useState(false);

  const {
    data: entry,
    isLoading,
    error,
  } = useQuery({
    queryKey,
    queryFn: getEntry,
    enabled,
  });

  const { handleStatusSelect, isMutating } = useListStatusMutations({
    ...writes,
    entry,
    onSettled: () => setShowStatusPicker(false),
  });

  return {
    entry,
    isLoading,
    error,
    showStatusPicker,
    setShowStatusPicker,
    handleStatusSelect,
    isMutating,
  };
};
