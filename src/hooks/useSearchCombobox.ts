/**
 * src/hooks/useSearchCombobox.ts
 *
 * The state behind both suggestion surfaces — the desktop navbar dropdown
 * and the mobile search sheet: the typed text (and its debounced twin for
 * AniList), the keyboard-highlighted row, the suggestion model, and what
 * opening a row or submitting the box does. The two surfaces differ only in
 * chrome, so they can't drift on behaviour.
 */
import { useState } from "react";
import { useNavigate } from "react-router";
import { useDebouncedValue } from "./useDebouncedValue";
import { useSearchSuggestions } from "./useSearchSuggestions";
import { useOpenSuggestion } from "./useOpenSuggestion";
import { REMOTE_DEBOUNCE_MS } from "./useAnimeSearch";
import type { SearchSuggestion } from "../utils/searchSuggestions";

export function useSearchCombobox(enabled: boolean) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const settledQuery = useDebouncedValue(query, REMOTE_DEBOUNCE_MS);
  const [activeIndex, setActiveIndex] = useState(-1);
  const model = useSearchSuggestions({ query, settledQuery, enabled });
  const { open, openingId, openError } = useOpenSuggestion(
    model.remember,
    enabled
  );

  /** -1 once the rows it pointed at are gone (the query changed under it). */
  const highlighted = activeIndex < model.options.length ? activeIndex : -1;

  /** New text means a new list of rows, so the highlight starts over. */
  const changeQuery = (value: string) => {
    setQuery(value);
    setActiveIndex(-1);
  };

  const openSuggestion = (suggestion: SearchSuggestion) =>
    void open(suggestion, query);

  /** ↵ with nothing highlighted: search the term, or browse on an empty box. */
  const submit = () => {
    const trimmed = query.trim();
    if (trimmed) model.remember(trimmed);
    navigate(model.seeAll?.href ?? "/search");
  };

  return {
    query,
    changeQuery,
    model,
    highlighted,
    setActiveIndex,
    openSuggestion,
    openingId,
    openError,
    submit,
  };
}
