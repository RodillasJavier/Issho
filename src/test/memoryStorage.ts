/**
 * src/test/memoryStorage.ts
 *
 * In-memory `Storage` for tests: Node's own experimental `localStorage`
 * global shadows jsdom's in this environment and is unusable without a
 * backing file. Install with `vi.stubGlobal("localStorage", memoryStorage())`
 * and undo with `vi.unstubAllGlobals()`.
 */
export const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
};
