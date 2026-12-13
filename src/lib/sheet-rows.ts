import { z } from "zod";
import { statuses, type Order, type OrderItem, type TrackedOrder } from "./menu";

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
const amount = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value.replace(/[₹,\s]/g, ""));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
};
/** The sheet holds both ISO timestamps and "YYYY-MM-DD HH:mm:ss" restaurant-local (IST) times. */
export function sheetDate(value: unknown): string {
  const raw = text(value);
  if (!raw) return "";
  const local = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(raw);
  const time = Date.parse(local ? `${local[1]}T${local[2]}+05:30` : raw);
  return Number.isNaN(time) ? "" : new Date(time).toISOString();
}
const status = (value: unknown) => {
  const raw = text(value);
  return statuses.find((s) => s.toLowerCase() === raw.toLowerCase()) ?? raw;
};
const itemSchema = z.array(z.record(z.string(), z.unknown()));
/** Only a real JSON array is read as item data; plain food names are kept as text, never parsed. */
export function sheetItems(value: unknown): {
  items: OrderItem[];
  structured: boolean;
  text: string;
} {
  const raw = Array.isArray(value) ? value : text(value);
  if (raw === "") return { items: [], structured: false, text: "" };
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    if (!raw.startsWith("[")) return namesOnly(raw);
    try {
      candidate = JSON.parse(raw);
    } catch {
      return namesOnly(raw);
    }
  }
  const parsed = itemSchema.safeParse(candidate);
  if (!parsed.success || parsed.data.length === 0)
    return namesOnly(typeof raw === "string" ? raw : "");
  const items = parsed.data.map((entry, index) => {
    const quantity = amount(entry["qty"] ?? entry["quantity"]);
    return {
      id: text(entry["item_id"] ?? entry["id"]) || `item-${index}`,
      name: text(entry["name"]) || "Unnamed item",
      unit_price: amount(entry["price"] ?? entry["unit_price"]),
      quantity: quantity !== null && Number.isInteger(quantity) && quantity > 0 ? quantity : null,
    };
  });
  return {
    items,
    structured: items.every((i) => i.quantity !== null),
    text: items.map((i) => i.name).join(", "),
  };
}
function namesOnly(raw: string) {
  const items = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name, index) => ({ id: `name-${index}`, name, unit_price: null, quantity: null }));
  return { items, structured: false, text: raw };
}
/** Maps one Google Sheets row as returned by the Admin API. Returns null for a wholly blank row. */
export function parseSheetRow(data: unknown, index: number): Order | null {
  const row = z.record(z.string(), z.unknown()).safeParse(data);
  if (!row.success) return null;
  const r = row.data;
  const items = sheetItems(r["Items JSON"] ?? r["items_json"] ?? r["items"]);
  const order: Order = {
    row: typeof r["row_number"] === "number" ? r["row_number"] : index + 2,
    order_id: text(r["Order ID"] ?? r["order_id"]),
    created_at: sheetDate(r["Created At"] ?? r["created_at"]),
    customer_name: text(r["Customer Name"] ?? r["customer_name"]),
    phone_number: text(r["Phone Number"] ?? r["phone_number"]),
    items: items.items,
    items_structured: items.structured,
    items_text: items.text,
    subtotal: amount(r["Subtotal"] ?? r["subtotal"]),
    total_amount: amount(r["Total Amount"] ?? r["total_amount"]),
    status: status(r["Order Status"] ?? r["status"]),
    special_instructions: text(r["Special Instructions"] ?? r["special_instructions"]),
    last_updated: sheetDate(r["Last Updated"] ?? r["last_updated"]),
  };
  if (!order.order_id && !order.customer_name && !order.items_text && !order.created_at)
    return null;
  return order;
}
export function parseTracked(data: Record<string, unknown>): TrackedOrder {
  const order_id = text(data["order_id"]);
  const state = status(data["status"]);
  if (!order_id || !state) throw new Error("The restaurant returned an incomplete order status.");
  return {
    order_id,
    customer_name: text(data["customer_name"]),
    status: state,
    total_amount: amount(data["total_amount"]),
  };
}
const count = (value: unknown) => (typeof value === "number" && value >= 0 ? value : null);
/** The Admin API's own all-time summary; any field it omits stays null and is not displayed. */
/** The written insights from the workflow's Gemini step, wherever the workflow puts them. Never invented. */
function insightText(r: Record<string, unknown>): string | null {
  const obj = z.record(z.string(), z.unknown());
  for (const key of ["insights", "ai_insights", "insight", "output", "text"]) {
    const value = r[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  const candidates = z.array(obj).safeParse(r["candidates"]);
  const holder = candidates.success ? (candidates.data[0] ?? r) : r;
  const content = obj.safeParse(holder["content"]);
  if (!content.success) return null;
  const parts = z.array(obj).safeParse(content.data["parts"]);
  if (!parts.success) return null;
  const written = parts.data
    .flatMap((p) => (p["thought"] !== true && typeof p["text"] === "string" ? [p["text"]] : []))
    .join("\n\n")
    .trim();
  return written || null;
}
export function parseBackendAnalytics(data: unknown) {
  const r = z.record(z.string(), z.unknown()).parse(Array.isArray(data) ? data[0] : data);
  const nested = z.record(z.string(), z.unknown()).safeParse(r["analytics"]);
  const figures = nested.success ? nested.data : r;
  const counts = z.record(z.string(), z.unknown()).safeParse(figures["status_counts"]);
  const products = z
    .array(z.record(z.string(), z.unknown()))
    .safeParse(figures["popular_products"]);
  return {
    insights: insightText(r),
    total_orders: count(figures["total_orders"]),
    total_revenue: count(figures["total_revenue"]),
    average_order_value: count(figures["average_order_value"]),
    status_counts: counts.success
      ? Object.entries(counts.data).flatMap(([name, n]) =>
          typeof n === "number" ? [{ status: name, count: n }] : [],
        )
      : [],
    popular_products: products.success
      ? products.data.flatMap((p) => {
          const quantity = count(p["quantity"]);
          const name = text(p["name"]);
          return name && quantity !== null ? [{ name, quantity }] : [];
        })
      : [],
  };
}
export type BackendAnalytics = ReturnType<typeof parseBackendAnalytics>;
