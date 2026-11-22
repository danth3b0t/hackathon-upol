import { useNavigate, useSearch } from "@tanstack/react-router";
import type { Search } from "../router";

/** Typed URL state of the app (tab, date, hour, mode, draft …). */
export function useAppSearch(): Search {
  return useSearch({ from: "__root__" });
}

/** Merges a patch into the URL state; replaces history for high-frequency changes (hour scrubbing). */
export function useSetSearch() {
  const navigate = useNavigate();
  return (patch: Partial<Search>, opts: { replace?: boolean } = {}) =>
    void navigate({
      to: "/",
      search: (s) => ({ ...(s as Search), ...patch }),
      replace: opts.replace,
    });
}
