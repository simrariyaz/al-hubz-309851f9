import { z } from "zod";
import { menu, statuses } from "./menu";
export const checkoutSchema = z.object({
  order_id: z.string().regex(/^AHZ-[A-F0-9]{16}$/),
  customer_name: z.string().trim().min(2).max(80),
  phone_number: z.string().regex(/^[6-9]\d{9}$/),
  special_instructions: z.string().max(1000),
  items: z
    .array(
      z.object({
        id: z.string().refine((id) => menu.some((item) => item.id === id), "Unknown dish"),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1)
    .max(40),
});
export const trackingSchema = z.object({
  order_id: z.string().trim().min(5).max(40),
  phone_number: z.string().regex(/^[6-9]\d{9}$/),
});
export const updateSchema = z.object({
  order_id: z.string().min(5).max(40),
  status: z.enum(statuses),
});
export function priceOrder(items: { id: string; quantity: number }[]) {
  return items.map((line) => {
    const dish = menu.find((item) => item.id === line.id);
    if (!dish) throw new Error("Unknown dish");
    return { id: dish.id, name: dish.name, unit_price: dish.price, quantity: line.quantity };
  });
}
