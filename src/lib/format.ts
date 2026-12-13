import { money, type Order } from "./menu";
export const amountText = (value: number | null) => (value === null ? "—" : money(value));
export const whenText = (iso: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
export const itemsText = (order: Order) =>
  order.items_structured
    ? order.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")
    : order.items_text || "—";
