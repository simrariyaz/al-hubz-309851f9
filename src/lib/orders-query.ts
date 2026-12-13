import { queryOptions } from "@tanstack/react-query";
import { getAdminOrders, getAdminAnalytics } from "./restaurant.functions";
/** How often the open orders dashboard re-reads the sheet. One request, paused while the tab is hidden. */
export const ORDERS_POLL_MS = 15_000;
export const ordersQuery = queryOptions({
  queryKey: ["admin-orders"],
  queryFn: () => getAdminOrders(),
  staleTime: 10_000,
  retry: false,
});
/** Each read runs the workflow's Gemini step, so it is fetched once per visit and only repeated on request. */
export const backendAnalyticsQuery = queryOptions({
  queryKey: ["admin-analytics-summary"],
  queryFn: () => getAdminAnalytics(),
  staleTime: 30 * 60_000,
  refetchOnWindowFocus: false,
  retry: false,
});
