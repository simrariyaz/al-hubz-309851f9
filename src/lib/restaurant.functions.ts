import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  checkoutSchema,
  trackingSchema,
  updateSchema,
  priceOrder,
  itemsJson,
} from "./orders.schema";
import { parseSheetRow, parseTracked, parseBackendAnalytics } from "./sheet-rows";

const message = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator(checkoutSchema)
  .handler(async ({ data }) => {
    try {
      const { n8nAction } = await import("./restaurant.server");
      const items = priceOrder(data.items);
      const total = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
      const confirmed = {
        success: true as const,
        order_id: data.order_id,
        status: "Order Placed",
        total,
        items: items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.unit_price })),
      };
      if (data.retry) {
        // The sheet has no unique constraint: on a retry, look for the first attempt before appending again.
        const existing = await n8nAction("customer", "track_order", {
          order_id: data.order_id,
          phone_number: data.phone_number,
        }).catch(() => null);
        if (existing && existing["order_id"] === data.order_id) return confirmed;
      }
      const result = await n8nAction("customer", "create_order", {
        order_id: data.order_id,
        customer_name: data.customer_name,
        phone_number: data.phone_number,
        items_json: itemsJson(items),
        subtotal: total,
        total_amount: total,
        status: "Order Placed",
        special_instructions: data.special_instructions,
      });
      if (result["order_id"] !== data.order_id)
        throw new Error(
          "The restaurant returned an incomplete confirmation. Please show your order reference to the team before retrying.",
        );
      return confirmed;
    } catch (error) {
      return {
        success: false as const,
        error: message(error, "Unable to place your order. Your cart has been kept."),
      };
    }
  });

export const trackOrder = createServerFn({ method: "POST" })
  .inputValidator(trackingSchema)
  .handler(async ({ data }) => {
    try {
      const { n8nAction } = await import("./restaurant.server");
      const order = parseTracked(await n8nAction("customer", "track_order", data));
      if (order.order_id.toUpperCase() !== data.order_id.toUpperCase())
        throw new Error("No matching order was found. Check your order ID and mobile number.");
      return { success: true as const, order };
    } catch (error) {
      return { success: false as const, error: message(error, "Unable to track this order.") };
    }
  });

export const signInAdmin = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(200) }),
  )
  .handler(async ({ data }) => {
    try {
      const { verifyPassword, adminSession } = await import("./restaurant.server");
      const valid = await verifyPassword(data.password);
      if (data.username !== "admin" || !valid)
        return { success: false as const, error: "Incorrect username or password." };
      const session = await adminSession();
      await session.update({ admin: true });
      return { success: true as const };
    } catch (error) {
      return { success: false as const, error: message(error, "Unable to sign in.") };
    }
  });

export const checkAdmin = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { adminSession } = await import("./restaurant.server");
    return { authenticated: (await adminSession()).data.admin === true };
  } catch {
    return { authenticated: false };
  }
});

export const signOutAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const { adminSession } = await import("./restaurant.server");
  await (await adminSession()).clear();
  return { success: true };
});

async function signedIn() {
  const { adminSession } = await import("./restaurant.server");
  try {
    return (await adminSession()).data.admin === true;
  } catch {
    return false;
  }
}
const signedOut = {
  success: false as const,
  unauthorized: true,
  error: "Your session has ended. Please sign in again.",
};

export const getAdminOrders = createServerFn({ method: "GET" }).handler(async () => {
  if (!(await signedIn())) return signedOut;
  try {
    const { n8nAdminRead } = await import("./restaurant.server");
    const rows = z.array(z.unknown()).safeParse(await n8nAdminRead("get_orders"));
    if (!rows.success) throw new Error("The restaurant service returned an unexpected order list.");
    const orders = rows.data.flatMap((row, index) => parseSheetRow(row, index) ?? []);
    orders.sort(
      (a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || b.row - a.row,
    );
    return { success: true as const, orders, fetched_at: new Date().toISOString() };
  } catch (error) {
    return {
      success: false as const,
      unauthorized: false,
      error: message(error, "Unable to retrieve orders."),
    };
  }
});

export const getAdminAnalytics = createServerFn({ method: "GET" }).handler(async () => {
  if (!(await signedIn())) return signedOut;
  try {
    const { n8nAdminRead } = await import("./restaurant.server");
    return {
      success: true as const,
      summary: parseBackendAnalytics(await n8nAdminRead("get_analytics")),
      generated_at: new Date().toISOString(),
    };
  } catch (error) {
    return {
      success: false as const,
      unauthorized: false,
      error: message(error, "Unable to retrieve the analytics summary."),
    };
  }
});

export const updateOrder = createServerFn({ method: "POST" })
  .inputValidator(updateSchema)
  .handler(async ({ data }) => {
    if (!(await signedIn())) return signedOut;
    try {
      const { n8nAction } = await import("./restaurant.server");
      const result = await n8nAction("admin", "update_order", data);
      if (result["order_id"] !== data.order_id || result["status"] !== data.status)
        throw new Error("The status update was not confirmed. Please refresh and try again.");
      return { success: true as const };
    } catch (error) {
      return {
        success: false as const,
        unauthorized: false,
        error: message(error, "Unable to update order."),
      };
    }
  });
