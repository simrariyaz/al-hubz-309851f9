import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkAdmin } from "@/lib/restaurant.functions";
import { ordersQuery } from "@/lib/orders-query";
import { analytics } from "@/lib/analytics";
import { money } from "@/lib/menu";
export const Route = createFileRoute("/admin/analytics")({
  beforeLoad: async () => {
    if (!(await checkAdmin()).authenticated) throw redirect({ to: "/admin" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery),
  head: () => ({
    meta: [
      { title: "Sales & Customer Analytics — Al Hubz" },
      {
        name: "description",
        content: "Real order, product and customer performance for Al Hubz restaurant.",
      },
      { property: "og:title", content: "Sales & Customer Analytics — Al Hubz" },
      { property: "og:description", content: "Restaurant performance based on actual orders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Analytics,
});
function Analytics() {
  const { data, refetch, isFetching } = useSuspenseQuery(ordersQuery);
  const [period, setPeriod] = useState("Last 30 Days");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const orders = data.success ? data.orders : [];
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
  const days = period === "Today" ? 1 : period === "Last 7 Days" ? 7 : 30;
  const cutoff = new Date(now);
  cutoff.setDate(now.getDate() - (days - 1));
  const selected = orders.filter((o) => {
    const date = day.format(new Date(o.created_at));
    if (period === "Custom Range") return (!from || date >= from) && (!to || date <= to);
    return date >= day.format(cutoff) && date <= day.format(now);
  });
  const metrics = analytics(selected);
  const hourly = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: selected.filter(
      (o) =>
        Number(
          new Intl.DateTimeFormat("en-GB", {
            hour: "2-digit",
            hour12: false,
            timeZone: "Asia/Kolkata",
          }).format(new Date(o.created_at)),
        ) === hour,
    ).length,
  }));
  const peak = hourly.reduce((best, h) => (h.count > best.count ? h : best), { hour: 0, count: 0 });
  const daily = [...new Set(selected.map((o) => day.format(new Date(o.created_at))))]
    .sort()
    .map((date) => ({
      date,
      total: analytics(selected.filter((o) => day.format(new Date(o.created_at)) === date)).revenue,
    }));
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="section-kicker">Al Hubz · Business insights</p>
          <h1 className="page-title">The bigger picture.</h1>
        </div>
        <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw />
          Refresh
        </Button>
      </div>
      <nav className="admin-tabs">
        <Button variant="ghost" asChild>
          <Link to="/admin">Orders</Link>
        </Button>
        <Button>Analytics</Button>
      </nav>
      <div className="flex flex-wrap gap-2 mb-6">
        {["Today", "Last 7 Days", "Last 30 Days", "Custom Range"].map((p) => (
          <Button
            key={p}
            variant={period === p ? "default" : "outline"}
            size="sm"
            onClick={() => setPeriod(p)}
          >
            {p}
          </Button>
        ))}
        {period === "Custom Range" && (
          <div className="flex gap-2 w-full mt-3">
            <label className="field">
              From
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="field">
              To
              <input type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        )}
      </div>
      {!data.success ? (
        <div role="alert" className="error-notice">
          {data.error}
        </div>
      ) : selected.length === 0 ? (
        <div className="empty-state">
          <BarChart3 />
          <h3>No orders in this period</h3>
          <p>Sales and customer insights appear when real orders arrive.</p>
        </div>
      ) : (
        <>
          <div className="metrics">
            {[
              ["Revenue", money(metrics.revenue)],
              ["Orders", metrics.totalOrders],
              ["Average order value", money(metrics.average)],
              ["Unique customers", metrics.customers],
              ["Repeat customers", metrics.repeatCustomers],
              ["Peak order hour", peak.count ? `${peak.hour}:00 – ${peak.hour + 1}:00` : "—"],
            ].map(([label, value]) => (
              <div key={label} className="metric">
                <p>{label}</p>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <section className="mb-10">
            <h2 className="font-display text-3xl">Revenue by day</h2>
            <p className="section-subtitle">Cancelled orders excluded from revenue.</p>
            <div className="table-scroll">
              <div className="chart-bars">
                {daily.map((d) => (
                  <div className="chart-column" key={d.date}>
                    <strong>{money(d.total)}</strong>
                    <progress
                      value={d.total}
                      max={Math.max(...daily.map((d) => d.total), 1)}
                      aria-label={`Revenue ${d.date}`}
                    />
                    <span>{d.date.slice(5)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-8 text-sm flex-wrap">
              <span>
                Last 7 days:{" "}
                {money(
                  analytics(
                    selected.filter(
                      (o) => Date.parse(o.created_at) >= now.getTime() - 7 * 86400000,
                    ),
                  ).revenue,
                )}
              </span>
              <span>
                Last 30 days:{" "}
                {money(
                  analytics(
                    selected.filter(
                      (o) => Date.parse(o.created_at) >= now.getTime() - 30 * 86400000,
                    ),
                  ).revenue,
                )}
              </span>
            </div>
          </section>
          <section className="mb-10">
            <h2 className="font-display text-3xl mb-5">Orders by status</h2>
            <div className="flex flex-wrap gap-4">
              {metrics.byStatus.map((s) => (
                <div key={s.status} className="status-badge">
                  {s.status} · {s.count}
                </div>
              ))}
            </div>
          </section>
          <section className="mb-10">
            <h2 className="font-display text-3xl">Dish performance</h2>
            <div className="table-scroll">
              <table className="orders-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Quantity sold</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.products.map((p) => (
                    <tr key={p.name}>
                      <td>{p.name}</td>
                      <td>{p.quantity}</td>
                      <td>{money(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2 className="font-display text-3xl">Your returning guests</h2>
            <div className="table-scroll">
              <table className="orders-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Orders</th>
                    <th>Total spend</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.customerRows.map((c, i) => (
                    <tr key={i}>
                      <td>{c.name}</td>
                      <td>{c.count}</td>
                      <td>{money(c.spend)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
