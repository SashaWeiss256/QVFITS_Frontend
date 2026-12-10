/* Media Query */
import { useCallback, useSyncExternalStore } from "react";

/**
 * Whether a media query matches, kept current as the window changes. For when only one of
 * two layouts should exist at all (two copies of a form would duplicate inputs and ids),
 * where hiding one with a Tailwind breakpoint would not do.
 */
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Narrower than Tailwind's `sm` (640px): a phone. */
export const PHONE = "(max-width: 639.98px)";
