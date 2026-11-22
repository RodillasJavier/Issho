/**
 * src/hooks/useUrlParam.ts
 *
 * One filter/sort value kept in the URL (`?key=value`, absent at its
 * default), so Back from a detail page restores the list the viewer left.
 * A value that fails `isValid` (a stale or hand-edited link) reads as the
 * default. Setting it always drops `useUrlPage`'s `page` in the same write:
 * page N of one filter means nothing in another.
 */
import { useSearchParams } from "react-router";
import { PAGE_PARAM } from "./useUrlPage";
import { patchSearchParams, URL_STATE_NAV } from "../utils/searchParams";

export function useUrlParam<T extends string>(
  key: string,
  defaultValue: T,
  isValid: (value: string) => value is T
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(key);
  const value = raw !== null && isValid(raw) ? raw : defaultValue;

  const setValue = (next: T) => {
    setSearchParams(
      (prev) =>
        patchSearchParams(prev, {
          [key]: next === defaultValue ? null : next,
          [PAGE_PARAM]: null,
        }),
      URL_STATE_NAV
    );
  };

  return [value, setValue] as const;
}
