import { useSession } from "#lib/api";
import { addDays, startOfWeek } from "#lib/dates";
import { useAppSearch } from "#lib/search";

/** Planner period: 3 months (13 weeks) from the URL 'from', else from the demo "today". */
export function usePeriod() {
  const { from } = useAppSearch();
  const session = useSession();
  const start = from ?? session.data?.today ?? "2027-04-12";
  const end = addDays(start, 91);
  const weeks = Array.from({ length: 13 }, (_, i) => addDays(startOfWeek(start), i * 7));
  return { start, end, weeks };
}
