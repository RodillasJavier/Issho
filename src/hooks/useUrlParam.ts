/**
 * src/hooks/useUrlParam.ts
 *
 * One filter/sort value kept in the URL (`?key=value`, absent at its
 * default), so Back from a detail page restores the list the viewer left.
 * A value that fails `isValid` (a stale or hand-edited link) reads as the
 * default. Changing it drops `useUrlPage`'s `page` in the same write: page
 * N of one filter means nothing in another. Re-setting the current value is
 * a no-op.
 */
import { PAGE_PARAM } from "./useUrlPage";
import { usePatchSearchParams } from "./usePatchSearchParams";

export function useUrlParam<T extends string>(
  key: string,
  defaultValue: T,
  isValid: (value: string | null) => value is T
) {
  const [searchParams, patchSearchParams] = usePatchSearchParams();
  const raw = searchParams.get(key);
  const value = isValid(raw) ? raw : defaultValue;

  const setValue = (next: T) => {
    const nextRaw = next === defaultValue ? null : next;
    // Re-selecting the current value is not "a different list": keep the
    // page rather than bouncing the viewer to page 1.
    if (nextRaw === raw) return;
    patchSearchParams({ [key]: nextRaw, [PAGE_PARAM]: null });
  };

  return [value, setValue] as const;
}
