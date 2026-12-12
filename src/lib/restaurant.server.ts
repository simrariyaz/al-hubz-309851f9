import { useSession, getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { statuses, type Order } from "./menu";
function sessionConfig() {
  const password = process.env["AL_HUBZ_SESSION_SECRET"];
  if (!password || password.length < 32) throw new Error("Secure admin access is not configured.");
  return {
    password,
    name: "al-hubz-admin",
    maxAge: 60 * 60 * 4,
    cookie: {
      httpOnly: true,
      sameSite: "strict" as const,
      secure: new URL(getRequest().url).protocol === "https:",
      path: "/",
    },
  };
}
export async function adminSession() {
  setResponseHeader("Cache-Control", "no-store");
  return useSession<{ admin: boolean }>(sessionConfig());
}
export async function requireAdmin() {
  const session = await adminSession();
  if (session.data.admin !== true) throw new Error("Please sign in to access restaurant orders.");
  return session;
}
export async function verifyPassword(password: string) {
  const expected = process.env["AL_HUBZ_ADMIN_PASSWORD"];
  if (!expected) throw new Error("Admin password is not configured.");
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(password)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const aa = new Uint8Array(a),
    bb = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < aa.length; i++) difference |= (aa[i] ?? 0) ^ (bb[i] ?? 0);
  return difference === 0;
}
export async function webhook(path: string, method: "GET" | "POST", body?: unknown) {
  const base = process.env["AL_HUBZ_N8N_WEBHOOK_BASE_URL"];
  const shared = process.env["AL_HUBZ_WEBHOOK_SECRET"];
  const gatewayKey = process.env["N8N_API_KEY"];
  const lovable = process.env["LOVABLE_API_KEY"];
  let url: string;
  let headers: Record<string, string> = { "Content-Type": "application/json" };
  if (gatewayKey && lovable) {
    url = `https://connector-gateway.lovable.dev/n8n/webhook/${path}`;
    headers = {
      ...headers,
      Authorization: `Bearer ${lovable}`,
      "X-Connection-Api-Key": gatewayKey,
    };
  } else {
    if (!base || !shared)
      throw new Error(
        path === "al-hubz-create-order"
          ? "Online ordering is not connected yet. Please ask the restaurant team to take your order. Your cart has been kept."
          : "The restaurant order service is not connected yet. Please contact the restaurant team for assistance.",
      );
    const parsed = new URL(base);
    if (parsed.protocol !== "https:") throw new Error("Restaurant connection must use HTTPS.");
    url = `${base.replace(/\/$/, "")}/${path}`;
  }
  if (shared) headers["X-Al-Hubz-Secret"] = shared;
  const response = await fetch(url, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(`n8n [${response.status}]: ${text}`);
    throw new Error(
      `The restaurant service is unavailable (${response.status}). Please try again. Your cart has been kept.`,
    );
  }
  const json = z.record(z.string(), z.unknown()).parse(await response.json());
  if (json["success"] !== true)
    throw new Error(
      typeof json["message"] === "string"
        ? json["message"]
        : "The restaurant could not complete this request. Please try again.",
    );
  return json;
}
const orderSchema = z.object({
  order_id: z.string(),
  created_at: z.string(),
  customer_name: z.string(),
  phone_number: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      unit_price: z.number().nonnegative(),
      quantity: z.number().int().positive(),
    }),
  ),
  subtotal: z.number().nonnegative(),
  total_amount: z.number().nonnegative(),
  status: z.enum(statuses),
  special_instructions: z.string().default(""),
  last_updated: z.string(),
});
export function parseOrder(data: unknown): Order {
  return orderSchema.parse(data);
}
