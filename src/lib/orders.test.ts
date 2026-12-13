import { describe, it, expect } from "vitest";
import { checkoutSchema, priceOrder, updateSchema, itemsJson } from "./orders.schema";
import { cartTotal } from "./menu";
import { analytics, trend } from "./analytics";
import {
  parseSheetRow,
  sheetDate,
  sheetItems,
  parseTracked,
  parseBackendAnalytics,
} from "./sheet-rows";
const valid = {
  order_id: "AHZ-1234567890ABCDEF",
  customer_name: "Test Guest",
  phone_number: "9876543210",
  special_instructions: "",
  items: [{ id: "hummus", quantity: 2 }],
};
const sheetRow = {
  row_number: 4,
  "Order ID": valid.order_id,
  "Created At": "2026-12-13 17:13:40",
  "Customer Name": "Test Guest",
  "Phone Number": 9876543210,
  "Items JSON": '[{"item_id":"hummus","name":"Classic Hummus","price":180,"qty":2}]',
  Subtotal: 360,
  "Total Amount": 360,
  "Order Status": "Completed",
  "Special Instructions": "",
  "Last Updated": "2026-12-13T17:13:40.659+05:30",
};
const row = (changes: Record<string, unknown> = {}) => {
  const order = parseSheetRow({ ...sheetRow, ...changes }, 0);
  if (!order) throw new Error("row was dropped");
  return order;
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
  it("sends items to the Customer API as item_id, name, price and qty", () =>
    expect(JSON.parse(itemsJson(priceOrder(valid.items)))).toEqual([
      { item_id: "hummus", name: "Classic Hummus", price: 180, qty: 2 },
    ]));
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
});
describe("Google Sheets rows", () => {
  it("reads the ten sheet columns into one order", () =>
    expect(row()).toMatchObject({
      row: 4,
      order_id: valid.order_id,
      customer_name: "Test Guest",
      phone_number: "9876543210",
      total_amount: 360,
      status: "Completed",
      items_structured: true,
      items: [{ id: "hummus", name: "Classic Hummus", unit_price: 180, quantity: 2 }],
    }));
  it("treats sheet times without a timezone as Indian time", () =>
    expect(sheetDate("2026-12-13 17:13:40")).toBe("2026-12-13T11:43:40.000Z"));
  it("shows plain food names without parsing them as JSON or inventing quantities", () =>
    expect(sheetItems("Chicken Mandi, Chicken Shawarma")).toEqual({
      structured: false,
      text: "Chicken Mandi, Chicken Shawarma",
      items: [
        { id: "name-0", name: "Chicken Mandi", unit_price: null, quantity: null },
        { id: "name-1", name: "Chicken Shawarma", unit_price: null, quantity: null },
      ],
    }));
  it("keeps blank totals blank instead of zero", () =>
    expect(row({ "Total Amount": "", Subtotal: "" })).toMatchObject({
      total_amount: null,
      subtotal: null,
    }));
  it("drops wholly blank rows", () =>
    expect(parseSheetRow({ row_number: 9, "Order ID": "", "Order Status": "" }, 0)).toBeNull());
  it("rejects a tracking answer without a status", () =>
    expect(() => parseTracked({ success: true, order_id: valid.order_id })).toThrow());
});
describe("Analytics from real rows", () => {
  it("handles empty analytics without invalid averages", () =>
    expect(analytics([])).toMatchObject({ totalOrders: 0, revenue: 0, average: 0, customers: 0 }));
  it("calculates real item sales and unique customers", () =>
    expect(
      analytics([row(), row({ row_number: 5, "Order ID": "AHZ-2222222222222222" })]),
    ).toMatchObject({
      totalOrders: 2,
      revenue: 720,
      average: 360,
      customers: 1,
      repeatCustomers: 1,
      products: [{ name: "Classic Hummus", quantity: 4, revenue: 720, share: 1 }],
    }));
  it("excludes cancelled orders from revenue but still counts them as orders", () =>
    expect(analytics([row(), row({ row_number: 5, "Order Status": "Cancelled" })])).toMatchObject({
      totalOrders: 2,
      revenue: 360,
      cancelled: 1,
    }));
  it("never counts product quantities from names-only orders", () =>
    expect(analytics([row({ "Items JSON": "Classic Hummus, Fresh Pita Bread" })])).toMatchObject({
      products: [],
      namesOnlyOrders: 1,
      itemisedOrders: 0,
      revenue: 360,
    }));
  it("groups pending and kitchen orders for the dashboard cards", () =>
    expect(
      analytics([
        row({ "Order Status": "Order Placed" }),
        row({ "Order Status": "Order Confirmed" }),
        row({ "Order Status": "Preparing" }),
        row({ "Order Status": "Almost Ready" }),
        row(),
      ]),
    ).toMatchObject({ pending: 2, preparing: 2, completed: 1 }));
  it("totals revenue per Indian calendar day", () =>
    expect(
      trend(
        [row(), row({ "Created At": "2026-12-14 00:10:00", "Total Amount": 100 })],
        "Daily",
      ).map((d) => [d.key, d.revenue]),
    ).toEqual([
      ["2026-12-13", 360],
      ["2026-12-14", 100],
    ]));
});
describe("AI insights from the Admin API", () => {
  it("shows the Gemini text exactly as returned and invents no figures", () => {
    const parsed = parseBackendAnalytics({
      content: { parts: [{ text: "### Sales\n* Total orders: 12", thoughtSignature: "abc" }] },
      finishReason: "STOP",
    });
    expect(parsed.insights).toBe("### Sales\n* Total orders: 12");
    expect(parsed.total_orders).toBeNull();
    expect(parsed.total_revenue).toBeNull();
    expect(parsed.popular_products).toEqual([]);
  });
  it("reports no insights when the answer carries none", () => {
    const parsed = parseBackendAnalytics({ total_orders: 12, total_revenue: 8514 });
    expect(parsed.insights).toBeNull();
    expect(parsed.total_orders).toBe(12);
  });
});
