import { type Order, statuses } from "./menu";
export function analytics(orders: Order[]) {
  const sales = orders.filter((o) => o.status !== "Cancelled");
  const revenue = sales.reduce((n, o) => n + o.total_amount, 0);
  const customers = new Map<string, { name: string; count: number; spend: number }>();
  const products = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const o of sales) {
    const customer = customers.get(o.phone_number) ?? { name: o.customer_name, count: 0, spend: 0 };
    customer.count++;
    customer.spend += o.total_amount;
    customers.set(o.phone_number, customer);
    for (const item of o.items) {
      const product = products.get(item.id) ?? { name: item.name, quantity: 0, revenue: 0 };
      product.quantity += item.quantity;
      product.revenue += item.quantity * item.unit_price;
      products.set(item.id, product);
    }
  }
  return {
    totalOrders: orders.length,
    revenue,
    average: sales.length ? revenue / sales.length : 0,
    customers: customers.size,
    repeatCustomers: [...customers.values()].filter((c) => c.count > 1).length,
    customerRows: [...customers.values()].sort((a, b) => b.spend - a.spend),
    products: [...products.values()].sort((a, b) => b.quantity - a.quantity),
    byStatus: statuses.map((status) => ({
      status,
      count: orders.filter((o) => o.status === status).length,
    })),
  };
}
