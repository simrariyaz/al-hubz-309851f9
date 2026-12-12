import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Search, RefreshCw, Check, LoaderCircle } from "lucide-react";
import { SiteShell } from "@/components/restaurant/site-shell";
import { Button } from "@/components/ui/button";
import { trackOrder } from "@/lib/restaurant.functions";
import { statuses, money, type Order } from "@/lib/menu";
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
function Tracking() {
  const search = Route.useSearch();
  const [id, setId] = useState(search.order);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const call = useServerFn(trackOrder);
  async function retrieve(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setOrder(null);
    try {
      const result = await call({
        data: { order_id: id.trim().toUpperCase(), phone_number: phone },
      });
      if (result.success) setOrder(result.order);
      else setError(result.error);
    } catch {
      setError("Unable to retrieve your order. Please try again.");
    } finally {
      setBusy(false);
    }
  }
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
          <section className="tracking-result">
            <div className="flex justify-between gap-4 items-center">
              <div>
                <h2 className="font-display text-3xl">Hello, {order.customer_name}.</h2>
                <p className="text-xs text-muted-foreground mt-2">{order.order_id}</p>
              </div>
              <Button variant="outline" disabled={busy} onClick={() => retrieve()}>
                <RefreshCw /> Refresh
              </Button>
            </div>
            {order.status === "Cancelled" ? (
              <div className="error-notice">
                This order has been cancelled. Please speak with the restaurant team.
              </div>
            ) : (
              <div className="progress-list">
                {statuses
                  .filter((s) => s !== "Cancelled")
                  .map((status, i) => (
                    <div
                      key={status}
                      className={`progress-step ${i <= statuses.indexOf(order.status) ? "done" : ""}`}
                    >
                      <i>{i <= statuses.indexOf(order.status) ? <Check size={14} /> : i + 1}</i>
                      {status}
                    </div>
                  ))}
              </div>
            )}
            {order.items.map((item) => (
              <div className="summary-row" key={item.id}>
                <span>
                  {item.quantity} × {item.name}
                </span>
                <span>{money(item.quantity * item.unit_price)}</span>
              </div>
            ))}
            <div className="summary-row">
              <strong>Total</strong>
              <strong>{money(order.total_amount)}</strong>
            </div>
            {order.special_instructions && (
              <p className="text-xs text-muted-foreground">
                Instructions: {order.special_instructions}
              </p>
            )}
          </section>
        )}
      </main>
    </SiteShell>
  );
}
