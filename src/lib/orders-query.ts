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
export const backendAnalyticsQuery = queryOptions({
  queryKey: ["admin-analytics-summary"],
  queryFn: () => getAdminAnalytics(),
  staleTime: 60_000,
  retry: false,
});
