/**
 * src/hooks/useNavigationKey.ts
 *
 * The location key of the viewer's last real navigation — a push or a
 * Back/Forward — ignoring REPLACEs, which are the current page rewriting its
 * own query string (a filter, a search box, `useUrlPage` clamping `?page=`).
 * Transient UI that should close "when the viewer goes somewhere" (the
 * navbar search, the phone search sheet) keys on this rather than on
 * `location.key`, so a page tweaking its URL underneath doesn't wipe it.
 */
import { useState } from "react";
import { useLocation, useNavigationType } from "react-router";

export function useNavigationKey(): string {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [key, setKey] = useState(location.key);
  const current =
    location.key !== key && navigationType !== "REPLACE" ? location.key : key;
  // Adjusted during render ("adjusting state when a prop changes"), so
  // consumers see the new key on the same render as the navigation.
  if (current !== key) setKey(current);
  return current;
}
