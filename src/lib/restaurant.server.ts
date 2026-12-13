import { useSession, getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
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
type Api = "customer" | "admin";
const unavailable = (api: Api) =>
  api === "customer"
    ? "Online ordering is not connected yet. Please ask the restaurant team for help. Your cart has been kept."
    : "The restaurant order service is not connected yet.";
/**
 * Single entry point for both n8n workflows. The admin key is attached here, server-side only,
 * and only for the Admin API, so customer actions can never carry privileged credentials.
 */
async function callN8n(
  api: Api,
  action: string,
  payload: Record<string, unknown> = {},
  timeoutMs = 20000,
) {
  const target =
    api === "customer" ? process.env["N8N_ORDER_WEBHOOK_URL"] : process.env["N8N_ADMIN_API_URL"];
  const adminKey = process.env["N8N_ADMIN_API_KEY"];
  if (!target || (api === "admin" && !adminKey)) throw new Error(unavailable(api));
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    throw new Error(unavailable(api));
  }
  if (url.protocol !== "https:") throw new Error("Restaurant connection must use HTTPS.");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (api === "admin" && adminKey) headers["x-alhubz-admin-key"] = adminKey;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ action, ...payload }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.error(`n8n ${api}/${action} network error`, error);
    throw new Error(
      error instanceof Error && error.name === "TimeoutError"
        ? "The restaurant service took too long to respond. Please try again."
        : "The restaurant service could not be reached. Please try again.",
    );
  }
  const body = await response.text();
  if (!response.ok) {
    console.error(`n8n ${api}/${action} [${response.status}]: ${body.slice(0, 500)}`);
    throw new Error(
      response.status === 401 || response.status === 403
        ? "The restaurant service rejected this request. Please ask the team to check the connection."
        : `The restaurant service is unavailable (${response.status}). Please try again.`,
    );
  }
  if (body.trim() === "") {
    console.error(`n8n ${api}/${action} returned an empty body`);
    throw new Error("The restaurant service returned no answer. Please try again.");
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    console.error(`n8n ${api}/${action} returned malformed JSON: ${body.slice(0, 200)}`);
    throw new Error("The restaurant service returned an unreadable answer. Please try again.");
  }
}
const record = z.record(z.string(), z.unknown());
/** For actions that answer `{ success, message, ... }`; anything but success:true is a failure. */
export async function n8nAction(api: Api, action: string, payload: Record<string, unknown>) {
  const parsed = record.safeParse(await callN8n(api, action, payload));
  if (!parsed.success)
    throw new Error("The restaurant service returned an unexpected answer. Please try again.");
  if (parsed.data["success"] !== true)
    throw new Error(
      typeof parsed.data["message"] === "string" && parsed.data["message"]
        ? parsed.data["message"]
        : "The restaurant could not complete this request. Please try again.",
    );
  return parsed.data;
}
/** For admin reads, whose answers are raw data (a row array or a summary object). */
export async function n8nAdminRead(action: "get_orders" | "get_analytics") {
  // get_analytics waits for the workflow's Gemini step, which takes far longer than a sheet read.
  const data = await callN8n("admin", action, {}, action === "get_analytics" ? 90000 : 20000);
  const failure = record.safeParse(data);
  if (failure.success && failure.data["success"] === false)
    throw new Error(
      typeof failure.data["message"] === "string"
        ? failure.data["message"]
        : "The restaurant could not complete this request.",
    );
  return data;
}
