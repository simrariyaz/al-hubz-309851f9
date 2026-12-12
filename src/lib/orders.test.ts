import { describe, it, expect } from "vitest";
import { checkoutSchema, priceOrder, updateSchema } from "./orders.schema";
import { cartTotal, type Order } from "./menu";
import { analytics } from "./analytics";
const valid = {
  order_id: "AHZ-1234567890ABCDEF",
  customer_name: "Test Guest",
  phone_number: "9876543210",
  special_instructions: "",
  items: [{ id: "hummus", quantity: 2 }],
};
describe("Restaurant order rules", () => {
  it("rejects an empty order", () =>
    expect(checkoutSchema.safeParse({ ...valid, items: [] }).success).toBe(false));
  it("requires a customer name", () =>
    expect(checkoutSchema.safeParse({ ...valid, customer_name: "" }).success).toBe(false));
  it("requires a valid mobile number", () =>
    expect(checkoutSchema.safeParse({ ...valid, phone_number: "123" }).success).toBe(false));
  it("rejects unknown menu items", () =>
    expect(
      checkoutSchema.safeParse({ ...valid, items: [{ id: "invalid", quantity: 1 }] }).success,
    ).toBe(false));
  it("uses catalogue INR prices for order totals", () => {
    expect(priceOrder(valid.items)).toEqual([
      { id: "hummus", name: "Classic Hummus", unit_price: 180, quantity: 2 },
    ]);
    expect(cartTotal(valid.items)).toBe(360);
  });
  it("rejects invalid statuses", () =>
    expect(updateSchema.safeParse({ order_id: valid.order_id, status: "Delivered" }).success).toBe(
      false,
    ));
  it("supports all requested progress states and cancellation", () => {
    for (const status of [
      "Order Placed",
      "Order Confirmed",
      "Preparing",
      "Almost Ready",
      "Ready",
      "Completed",
      "Cancelled",
    ])
      expect(updateSchema.safeParse({ order_id: valid.order_id, status }).success).toBe(true);
  });
  it("handles empty analytics without invalid averages", () =>
    expect(analytics([])).toMatchObject({ totalOrders: 0, revenue: 0, average: 0, customers: 0 }));
  it("calculates real item sales and unique customers", () => {
    const order: Order = {
      order_id: valid.order_id,
      created_at: "2026-12-12T06:00:00Z",
      customer_name: "Test Guest",
      phone_number: valid.phone_number,
      items: priceOrder(valid.items),
      subtotal: 360,
      total_amount: 360,
      status: "Completed",
      special_instructions: "",
      last_updated: "2026-12-12T06:00:00Z",
    };
    expect(analytics([order, { ...order, order_id: "AHZ-2222222222222222" }])).toMatchObject({
      totalOrders: 2,
      revenue: 720,
      average: 360,
      customers: 1,
      repeatCustomers: 1,
      products: [{ name: "Classic Hummus", quantity: 4, revenue: 720 }],
    });
  });
});
