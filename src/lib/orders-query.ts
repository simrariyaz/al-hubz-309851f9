import { queryOptions } from "@tanstack/react-query";
import { getAdminOrders } from "./restaurant.functions";
export const ordersQuery = queryOptions({
  queryKey: ["admin-orders"],
  queryFn: () => getAdminOrders(),
  staleTime: 60_000,
  retry: false,
});
