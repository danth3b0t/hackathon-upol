import { useSyncExternalStore } from "react";

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** Phone layout below Tailwind's md breakpoint (bottom sheet instead of the floating panel). */
export const useIsPhone = () => useMedia("(max-width: 767.98px)");
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
