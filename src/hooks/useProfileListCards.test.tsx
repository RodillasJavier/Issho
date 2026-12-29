/**
 * src/hooks/useProfileListCards.test.tsx
 *
 * The series metadata is keyed on every franchise in the list, so editing the
 * list starts a new fetch. The other series mustn't lose their names to it,
 * and a list with no series mustn't wait for one that never runs.
 */
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeFranchise, makeFranchiseListEntry } from "../test/factories";
import type { Franchise, MediaType } from "../types/database.types";
import type { ListEntry } from "../types/listEntry";
import { fetchFranchises } from "../services/supabase/franchises";
import { userListQueryKey } from "../services/supabase/userLists";
import { useProfileListCards } from "./useProfileListCards";

vi.mock("../supabase-client", () => ({ default: {} }));
vi.mock("../services/supabase/franchises", () => ({
  fetchFranchises: vi.fn(),
}));

const USER = "user-1";
const series = (key: number): ListEntry =>
  makeFranchiseListEntry({ id: `uf-${key}`, franchise_key: key });
const row = (key: number): Franchise =>
  makeFranchise({ anilist_root_id: key, display_title: `Show ${key}` });

const setup = async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData(userListQueryKey(USER), [series(1), series(2)]);
  vi.mocked(fetchFranchises).mockResolvedValueOnce([row(1), row(2)]);
  const hook = renderHook(
    ({ media }: { media: MediaType }) =>
      useProfileListCards(USER, media, { staleTime: Infinity }),
    {
      initialProps: { media: "anime" },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    }
  );
  await waitFor(() => expect(hook.result.current.franchisesSettled).toBe(true));
  return { queryClient, ...hook };
};

const titles = (cards: { title: string }[]) => cards.map((card) => card.title);

beforeEach(() => {
  vi.mocked(fetchFranchises).mockReset();
});

describe("useProfileListCards", () => {
  it("keeps the other series' names while an edited list reloads", async () => {
    const { result, queryClient } = await setup();
    let resolve: (rows: Franchise[]) => void = () => {};
    vi.mocked(fetchFranchises).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      })
    );

    act(() => {
      queryClient.setQueryData(userListQueryKey(USER), [series(1)]);
    });
    await waitFor(() => expect(fetchFranchises).toHaveBeenCalledTimes(2));
    expect(titles(result.current.seriesCards)).toEqual(["Show 1"]);
    expect(result.current.franchisesSettled).toBe(false);
    expect(result.current.franchisesLoading).toBe(true);

    await act(async () => resolve([row(1)]));
    await waitFor(() => expect(result.current.franchisesSettled).toBe(true));
    expect(result.current.franchisesLoading).toBe(false);
  });

  it("isn't left loading on a site whose list has no series", async () => {
    const { result, rerender } = await setup();
    rerender({ media: "manga" });

    expect(result.current.seriesCards).toEqual([]);
    expect(result.current.franchisesLoading).toBe(false);
    expect(result.current.franchisesSettled).toBe(true);
  });
});
