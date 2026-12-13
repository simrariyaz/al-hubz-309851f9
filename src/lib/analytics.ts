import { type Order, statuses } from "./menu";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
/** Restaurant-local (IST) calendar day, YYYY-MM-DD; empty when the row has no usable date. */
export const istDay = (iso: string | Date) => {
  if (iso === "") return "";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return Number.isNaN(date.getTime()) ? "" : dayFormat.format(date);
};
export const shiftDay = (day: string, delta: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
};
export const pendingStatuses: readonly string[] = ["Order Placed", "Order Confirmed"];
export const kitchenStatuses: readonly string[] = ["Preparing", "Almost Ready"];
const customerKey = (o: Order) => o.phone_number;

/**
 * Figures come only from the rows given. Cancelled orders are left out of revenue, product and
 * customer sales; rows with a blank total add nothing to revenue or to the average.
 * `history` is the full order list, used to tell new customers from returning ones.
 */
export function analytics(orders: Order[], history: Order[] = orders) {
  const sales = orders.filter((o) => o.status !== "Cancelled");
  const priced = sales.filter((o) => o.total_amount !== null);
  const revenue = priced.reduce((n, o) => n + (o.total_amount ?? 0), 0);
  const customers = new Map<
    string,
    { name: string; phone: string; count: number; spend: number }
  >();
  const products = new Map<string, { name: string; quantity: number; revenue: number }>();
  let itemisedOrders = 0;
  let namesOnlyOrders = 0;
  for (const o of sales) {
    const key = customerKey(o);
    if (key) {
      const customer = customers.get(key) ?? {
        name: o.customer_name,
        phone: `••••••${key.slice(-4)}`,
        count: 0,
        spend: 0,
      };
      customer.count++;
      customer.spend += o.total_amount ?? 0;
      if (!customer.name) customer.name = o.customer_name;
      customers.set(key, customer);
    }
    if (o.items.length === 0) continue;
    if (!o.items_structured) {
      namesOnlyOrders++;
      continue;
    }
    itemisedOrders++;
    for (const item of o.items) {
      const id = item.name.toLowerCase();
      const product = products.get(id) ?? { name: item.name, quantity: 0, revenue: 0 };
      product.quantity += item.quantity ?? 0;
      product.revenue += (item.quantity ?? 0) * (item.unit_price ?? 0);
      products.set(id, product);
    }
  }
  const firstSeen = new Map<string, number>();
  for (const o of history) {
    const key = customerKey(o);
    const time = Date.parse(o.created_at);
    if (!key || o.status === "Cancelled" || Number.isNaN(time)) continue;
    firstSeen.set(key, Math.min(firstSeen.get(key) ?? Infinity, time));
  }
  const times = sales.map((o) => Date.parse(o.created_at)).filter((t) => !Number.isNaN(t));
  const earliest = times.length ? Math.min(...times) : Infinity;
  const newCustomers = [...customers.keys()].filter(
    (key) => (firstSeen.get(key) ?? Infinity) >= earliest,
  ).length;
  const productRevenue = [...products.values()].reduce((n, p) => n + p.revenue, 0);
  const known = new Set<string>(statuses);
  const otherStatuses = [...new Set(orders.map((o) => o.status).filter((s) => !known.has(s)))];
  const count = (list: readonly string[]) => orders.filter((o) => list.includes(o.status)).length;
  return {
    totalOrders: orders.length,
    revenue,
    average: priced.length ? revenue / priced.length : 0,
    customers: customers.size,
    newCustomers,
    returningCustomers: customers.size - newCustomers,
    repeatCustomers: [...customers.values()].filter((c) => c.count > 1).length,
    ordersPerCustomer: customers.size ? sales.length / customers.size : 0,
    averageCustomerSpend: customers.size ? revenue / customers.size : 0,
    customerRows: [...customers.values()].sort((a, b) => b.spend - a.spend || b.count - a.count),
    products: [...products.values()]
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .map((p) => ({ ...p, share: productRevenue ? p.revenue / productRevenue : 0 })),
    itemisedOrders,
    namesOnlyOrders,
    pending: count(pendingStatuses),
    preparing: count(kitchenStatuses),
    ready: count(["Ready"]),
    completed: count(["Completed"]),
    cancelled: count(["Cancelled"]),
    byStatus: [...statuses, ...otherStatuses].map((status) => ({
      status: status || "No status",
      count: orders.filter((o) => o.status === status).length,
    })),
  };
}

export type Granularity = "Daily" | "Weekly" | "Monthly";
const bucket = (day: string, granularity: Granularity) => {
  if (granularity === "Monthly") return day.slice(0, 7);
  if (granularity === "Daily") return day;
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return shiftDay(day, -weekday);
};
/** Revenue, order and customer totals per period. Only periods that contain real orders appear. */
export function trend(orders: Order[], granularity: Granularity) {
  const groups = new Map<string, Order[]>();
  for (const o of orders) {
    const day = istDay(o.created_at);
    if (!day) continue;
    const key = bucket(day, granularity);
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, group]) => {
      const m = analytics(group, orders);
      return {
        key,
        label: granularity === "Monthly" ? key : key.slice(5),
        revenue: m.revenue,
        orders: m.totalOrders,
        customers: m.customers,
        newCustomers: m.newCustomers,
      };
    });
}
