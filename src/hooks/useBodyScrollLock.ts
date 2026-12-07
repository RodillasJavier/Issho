/**
 * src/hooks/useBodyScrollLock.ts
 *
 * Keeps the page from scrolling behind a modal or full-screen sheet while the
 * calling component is mounted, restoring whatever overflow it had before.
 */
import { useEffect } from "react";

export function useBodyScrollLock() {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
}
