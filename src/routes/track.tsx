import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, RefreshCw, Check, LoaderCircle } from "lucide-react";
import { SiteShell } from "@/components/restaurant/site-shell";
import { Button } from "@/components/ui/button";
import { trackOrder } from "@/lib/restaurant.functions";
import { statuses, money, type TrackedOrder } from "@/lib/menu";
export const Route = createFileRoute("/track")({
  validateSearch: (search: Record<string, unknown>) => ({
    order: typeof search["order"] === "string" ? search["order"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Track Your Order — Al Hubz" },
      {
        name: "description",
        content: "Track your Al Hubz order securely with your order ID and mobile number.",
      },
      { property: "og:title", content: "Track Your Order — Al Hubz" },
      { property: "og:description", content: "Follow your meal from our kitchen to your table." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tracking,
});
const steps = statuses.filter((s) => s !== "Cancelled");
const REFRESH_MS = 30_000;
function Tracking() {
  const search = Route.useSearch();
  const [id, setId] = useState(search.order);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [checkedAt, setCheckedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const call = useServerFn(trackOrder);
  // The details that found the order, kept in memory only so it can be refreshed without retyping.
  const lookup = useRef<{ order_id: string; phone_number: string } | null>(null);
  const running = useRef(false);
  const refresh = useCallback(
    async (silent: boolean) => {
      if (!lookup.current || running.current) return;
      running.current = true;
      if (!silent) setBusy(true);
      try {
        const result = await call({ data: lookup.current });
        if (result.success) {
          setOrder(result.order);
          setCheckedAt(new Date().toLocaleTimeString("en-IN", { timeStyle: "short" }));
          setError("");
        } else if (!silent) {
          setError(result.error);
        }
      } catch {
        if (!silent) setError("Unable to retrieve your order. Please check your connection.");
      } finally {
        running.current = false;
        if (!silent) setBusy(false);
      }
    },
    [call],
  );
  async function retrieve(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    lookup.current = { order_id: id.trim().toUpperCase(), phone_number: phone.trim() };
    setOrder(null);
    setError("");
    await refresh(false);
  }
  const finished = order ? order.status === "Completed" || order.status === "Cancelled" : true;
  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh(true);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [finished, refresh]);
  const position = order ? (steps as readonly string[]).indexOf(order.status) : -1;
  return (
    <SiteShell>
      <main className="container-page content-page">
        <div className="tracking-title">
          <p className="section-kicker">From our kitchen to your table</p>
          <h1 className="page-title">Something good is on its way.</h1>
          <p className="section-subtitle">
            Check in on your order with your order ID and mobile number.
          </p>
        </div>
        <form className="tracking-form" onSubmit={retrieve}>
          <label className="field">
            Order ID
            <input
              required
              placeholder="AHZ-…"
              maxLength={40}
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </label>
          <label className="field">
            Mobile number
            <input
              required
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              placeholder="Number used to place your order"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={busy} className="w-full h-12">
            {busy ? <LoaderCircle className="animate-spin" /> : <Search />}{" "}
            {busy ? "Checking your order…" : "Find my order"}
          </Button>
          {error && (
            <div role="alert" className="error-notice">
              {error}
            </div>
          )}
        </form>
        {order && (
          <section className="tracking-result" aria-live="polite">
            <div className="flex justify-between gap-4 items-center">
              <div>
                <h2 className="font-display text-3xl">
                  {order.customer_name ? `Hello, ${order.customer_name}.` : "Your order"}
                </h2>
                <p className="text-xs text-muted-foreground mt-2">{order.order_id}</p>
              </div>
              <Button variant="outline" disabled={busy} onClick={() => refresh(false)}>
                <RefreshCw className={busy ? "animate-spin" : ""} /> Refresh
              </Button>
            </div>
            <p className="my-5">
              <span className="text-xs text-muted-foreground">Current status</span>
              <br />
              <strong className="font-display text-3xl">{order.status}</strong>
            </p>
            {order.status === "Cancelled" ? (
              <div className="error-notice">
                This order has been cancelled. Please speak with the restaurant team.
              </div>
            ) : position < 0 ? (
              <div className="info-notice">
                The restaurant has set a status we don’t show a timeline for. Please ask the team if
                you need more detail.
              </div>
            ) : (
              <ol className="progress-list">
                {steps.map((status, i) => (
                  <li
                    key={status}
                    aria-current={i === position ? "step" : undefined}
                    className={`progress-step ${i < position || order.status === "Completed" ? "done" : i === position ? "current" : ""}`}
                  >
                    <i>
                      {i < position || order.status === "Completed" ? <Check size={14} /> : i + 1}
                    </i>
                    {status}
                  </li>
                ))}
              </ol>
            )}
            <div className="summary-row">
              <strong>Order total</strong>
              <strong>{order.total_amount === null ? "—" : money(order.total_amount)}</strong>
            </div>
            <p className="text-xs text-muted-foreground">
              {checkedAt && `Last checked at ${checkedAt}. `}
              {finished ? "" : "This page checks for updates every 30 seconds while it stays open."}
            </p>
          </section>
        )}
      </main>
    </SiteShell>
  );
}
