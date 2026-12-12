import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkoutSchema, trackingSchema, updateSchema, priceOrder } from "./orders.schema";
export const submitOrder = createServerFn({ method: "POST" })
  .inputValidator(checkoutSchema)
  .handler(async ({ data }) => {
    try {
      const { webhook } = await import("./restaurant.server");
      const items = priceOrder(data.items);
      const total = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
      const result = await webhook("al-hubz-create-order", "POST", {
        ...data,
        items,
        items_json: JSON.stringify(items),
        subtotal: total,
        total_amount: total,
        status: "Order Placed",
      });
      if (result["order_id"] !== data.order_id || result["status"] !== "Order Placed")
        throw new Error(
          "The restaurant returned an incomplete confirmation. Please contact the team with your order ID before retrying.",
        );
      return { success: true as const, order_id: data.order_id, status: "Order Placed", total };
    } catch (error) {
      return {
        success: false as const,
        error:
          error instanceof Error
            ? error.message
            : "Unable to place your order. Your cart has been kept.",
      };
    }
  });
export const trackOrder = createServerFn({ method: "POST" })
  .inputValidator(trackingSchema)
  .handler(async ({ data }) => {
    try {
      const { webhook, parseOrder } = await import("./restaurant.server");
      const result = await webhook("al-hubz-track-order", "POST", data);
      const order = parseOrder(result["order"]);
      if (order.order_id !== data.order_id || order.phone_number !== data.phone_number)
        throw new Error("No matching order was found. Check your order ID and mobile number.");
      return { success: true as const, order };
    } catch (error) {
      return {
        success: false as const,
        error: error instanceof Error ? error.message : "Unable to track this order.",
      };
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
      return {
        success: false as const,
        error: error instanceof Error ? error.message : "Unable to sign in.",
      };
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
export const getAdminOrders = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { requireAdmin, webhook, parseOrder } = await import("./restaurant.server");
    await requireAdmin();
    const result = await webhook("al-hubz-get-orders", "GET");
    const raw = z.array(z.unknown()).parse(result["orders"]);
    return {
      success: true as const,
      orders: raw
        .map(parseOrder)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unable to retrieve orders.",
    };
  }
});
export const updateOrder = createServerFn({ method: "POST" })
  .inputValidator(updateSchema)
  .handler(async ({ data }) => {
    try {
      const { requireAdmin, webhook } = await import("./restaurant.server");
      await requireAdmin();
      const result = await webhook("al-hubz-update-order", "POST", data);
      if (result["order_id"] !== data.order_id || result["status"] !== data.status)
        throw new Error("The status update was not confirmed. Please refresh and try again.");
      return { success: true as const };
    } catch (error) {
      return {
        success: false as const,
        error: error instanceof Error ? error.message : "Unable to update order.",
      };
    }
  });
