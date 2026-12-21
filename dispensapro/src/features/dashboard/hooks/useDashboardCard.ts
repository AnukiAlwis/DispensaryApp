import { useQuery, UseQueryResult } from "@tanstack/react-query";
import { PeriodKey } from "../types";

const MINUTE = 60_000;

/**
 * Loads one dashboard card. Each card loads, refreshes and fails on its own. Figures refresh when the
 * period changes, when the user comes back to the page, and every minute while Today is shown (or always,
 * for live cards such as the queue).
 */
export function useDashboardCard<T>(
  card: string,
  period: PeriodKey | null,
  load: () => Promise<T>,
  options: { live?: boolean; enabled?: boolean } = {},
): UseQueryResult<T, Error> {
  const refreshEveryMinute = options.live || period === "TODAY";
  return useQuery({
    queryKey: ["dashboard", card, period],
    queryFn: load,
    enabled: options.enabled ?? true,
    refetchOnWindowFocus: true,
    refetchInterval: refreshEveryMinute ? MINUTE : false,
    retry: 1,
  });
}
