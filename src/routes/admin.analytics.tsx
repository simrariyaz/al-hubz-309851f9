import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { RefreshCw, BarChart3, Sparkles } from "lucide-react";
import Markdown from "react-markdown";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { checkAdmin } from "@/lib/restaurant.functions";
import { ordersQuery, backendAnalyticsQuery } from "@/lib/orders-query";
import { analytics, istDay, shiftDay, trend, type Granularity } from "@/lib/analytics";
import { money } from "@/lib/menu";
import { whenText } from "@/lib/format";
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
const periods = ["Today", "Last 7 Days", "Last 30 Days", "All Time", "Custom Range"] as const;
const granularities: Granularity[] = ["Daily", "Weekly", "Monthly"];
const ink = "var(--foreground)";
const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  fontSize: 12,
};
function ChartCard(props: { title: string; note: string; empty?: boolean; children: ReactNode }) {
  // Charts measure their container, so they are drawn only in the browser.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <section className="chart-card">
      <h3>{props.title}</h3>
      <p>{props.note}</p>
      {props.empty ? (
        <p className="info-notice">Not enough recorded data to draw this chart yet.</p>
      ) : (
        <div className="chart-area">{ready ? props.children : null}</div>
      )}
    </section>
  );
}
function Analytics() {
  const { data, refetch, isFetching } = useSuspenseQuery(ordersQuery);
  const summary = useQuery(backendAnalyticsQuery);
  const router = useRouter();
  const [period, setPeriod] = useState<(typeof periods)[number]>("Last 30 Days");
  const [granularity, setGranularity] = useState<Granularity>("Daily");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const orders = data.success ? data.orders : [];
  const expired = !data.success && data.unauthorized;
  useEffect(() => {
    if (!expired) return;
    router.options.context.queryClient.removeQueries({ queryKey: ["admin-orders"] });
    void router.navigate({ to: "/admin" });
  }, [expired, router]);
  const today = istDay(new Date());
  const since = (days: number) => shiftDay(today, -(days - 1));
  const inRange = (start: string, end: string) =>
    orders.filter((o) => {
      const day = istDay(o.created_at);
      return day !== "" && (!start || day >= start) && (!end || day <= end);
    });
  const selected =
    period === "All Time"
      ? orders
      : period === "Custom Range"
        ? inRange(from, to)
        : inRange(since(period === "Today" ? 1 : period === "Last 7 Days" ? 7 : 30), today);
  const all = analytics(orders);
  const metrics = analytics(selected, orders);
  const series = trend(selected, granularity);
  const undated = orders.filter((o) => !o.created_at).length;
  const statusData = metrics.byStatus.filter((s) => s.count > 0);
  const topProducts = metrics.products.slice(0, 8);
  const least = metrics.products.length >= 4 ? metrics.products.slice(-3).reverse() : [];
  const backend = summary.data?.success ? summary.data.summary : null;
  const generatedAt = summary.data?.success ? summary.data.generated_at : "";
  const hasFigures =
    backend !== null &&
    (backend.total_orders !== null ||
      backend.total_revenue !== null ||
      backend.average_order_value !== null);
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="section-kicker">Al Hubz · Business insights</p>
          <h1 className="page-title">The bigger picture.</h1>
        </div>
        <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>
      <nav className="admin-tabs">
        <Button variant="ghost" asChild>
          <Link to="/admin">Orders</Link>
        </Button>
        <Button>Analytics</Button>
      </nav>
      {!data.success ? (
        <div role="alert" className="error-notice">
          {data.error}
          <p className="mt-2">No figures are shown until the restaurant service answers.</p>
        </div>
      ) : (
        <>
          <h2 className="font-display text-3xl mb-4">Revenue at a glance</h2>
          <div className="metrics four">
            {[
              ["Total revenue", money(all.revenue)],
              ["Today’s revenue", money(analytics(inRange(today, today), orders).revenue)],
              ["Last 7 days", money(analytics(inRange(since(7), today), orders).revenue)],
              ["Last 30 days", money(analytics(inRange(since(30), today), orders).revenue)],
            ].map(([label, value]) => (
              <div key={label} className="metric">
                <p>{label}</p>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="filter-row">
            {periods.map((p) => (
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
              <>
                <label>
                  From
                  <input
                    type="date"
                    max={to || today}
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    type="date"
                    min={from}
                    max={today}
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                  />
                </label>
              </>
            )}
          </div>
          {undated > 0 && period !== "All Time" && (
            <p className="info-notice">
              {undated} order{undated === 1 ? " has" : "s have"} no readable date and only appear
              under All Time.
            </p>
          )}
          {selected.length === 0 ? (
            <div className="empty-state">
              <BarChart3 />
              <h3>No orders in this period</h3>
              <p>Sales and customer insights appear when real orders arrive.</p>
            </div>
          ) : (
            <>
              <div className="metrics four">
                {[
                  ["Revenue", money(metrics.revenue)],
                  ["Orders", metrics.totalOrders],
                  ["Average order value", money(Math.round(metrics.average))],
                  ["Pending", metrics.pending],
                  ["Being prepared", metrics.preparing],
                  ["Completed", metrics.completed],
                  ["Cancelled", metrics.cancelled],
                  ["Unique customers", metrics.customers],
                ].map(([label, value]) => (
                  <div key={label} className="metric">
                    <p>{label}</p>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="filter-row">
                <span className="text-xs text-muted-foreground">Trends by</span>
                {granularities.map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant={granularity === g ? "default" : "ghost"}
                    onClick={() => setGranularity(g)}
                  >
                    {g}
                  </Button>
                ))}
              </div>
              <div className="chart-grid">
                <ChartCard
                  title="Revenue trend"
                  note="Cancelled orders and orders without a recorded total are excluded."
                  empty={series.length === 0}
                >
                  <ResponsiveContainer>
                    <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" stroke={ink} tickLine={false} />
                      <YAxis stroke={ink} tickLine={false} width={48} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v) => [money(Number(v)), "Revenue"]}
                      />
                      <Area
                        dataKey="revenue"
                        type="monotone"
                        stroke="var(--primary)"
                        fill="var(--accent)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>
                <ChartCard
                  title="Order trend"
                  note="Every order placed, including cancelled ones."
                  empty={series.length === 0}
                >
                  <ResponsiveContainer>
                    <BarChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" stroke={ink} tickLine={false} />
                      <YAxis stroke={ink} tickLine={false} width={32} allowDecimals={false} />
                      <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--secondary)" }} />
                      <Bar
                        dataKey="orders"
                        name="Orders"
                        fill="var(--olive)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
                <ChartCard title="Orders by status" note="Where orders in this period stand now.">
                  <ResponsiveContainer>
                    <BarChart data={statusData} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid stroke="var(--border)" horizontal={false} />
                      <XAxis type="number" stroke={ink} tickLine={false} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="status"
                        stroke={ink}
                        tickLine={false}
                        width={104}
                      />
                      <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--secondary)" }} />
                      <Bar
                        dataKey="count"
                        name="Orders"
                        fill="var(--primary)"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
                <ChartCard
                  title="Most popular dishes"
                  note="Quantity sold, counted only from orders that recorded quantities."
                  empty={topProducts.length === 0}
                >
                  <ResponsiveContainer>
                    <BarChart data={topProducts} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid stroke="var(--border)" horizontal={false} />
                      <XAxis type="number" stroke={ink} tickLine={false} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        stroke={ink}
                        tickLine={false}
                        width={130}
                      />
                      <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--secondary)" }} />
                      <Bar
                        dataKey="quantity"
                        name="Quantity sold"
                        fill="var(--olive)"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
                <ChartCard
                  title="Customer trend"
                  note="Customers who ordered, and how many of them were ordering for the first time."
                  empty={series.length === 0 || metrics.customers === 0}
                >
                  <ResponsiveContainer>
                    <LineChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="label" stroke={ink} tickLine={false} />
                      <YAxis stroke={ink} tickLine={false} width={32} allowDecimals={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Line
                        dataKey="customers"
                        name="Customers"
                        stroke="var(--primary)"
                        strokeWidth={2}
                      />
                      <Line
                        dataKey="newCustomers"
                        name="New customers"
                        stroke="var(--olive)"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
              <section className="mb-10">
                <h2 className="font-display text-3xl">Dish performance</h2>
                {metrics.namesOnlyOrders > 0 && (
                  <p className="info-notice">
                    {metrics.namesOnlyOrders} of {metrics.namesOnlyOrders + metrics.itemisedOrders}{" "}
                    orders in this period saved dish names only, without quantities or prices. They
                    are left out of the figures below rather than estimated, so dish totals are
                    lower than actual sales.
                  </p>
                )}
                {metrics.products.length === 0 ? (
                  <p className="info-notice">
                    No order in this period recorded dish quantities, so dish rankings cannot be
                    calculated.
                  </p>
                ) : (
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Dish</th>
                          <th>Quantity sold</th>
                          <th>Sales</th>
                          <th>Share of dish sales</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.products.map((p, i) => (
                          <tr key={p.name}>
                            <td>{i + 1}</td>
                            <td>{p.name}</td>
                            <td>{p.quantity}</td>
                            <td>{money(p.revenue)}</td>
                            <td>{Math.round(p.share * 100)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {least.length > 0 && (
                  <p className="text-sm mt-4">
                    Least ordered: {least.map((p) => `${p.name} (${p.quantity})`).join(", ")}
                  </p>
                )}
              </section>
              <section className="mb-10">
                <h2 className="font-display text-3xl mb-4">Your guests</h2>
                <div className="metrics four">
                  {[
                    ["Unique customers", metrics.customers],
                    ["New customers", metrics.newCustomers],
                    ["Returning from earlier", metrics.returningCustomers],
                    ["Ordered more than once", metrics.repeatCustomers],
                    ["Orders per customer", metrics.ordersPerCustomer.toFixed(1)],
                    ["Average customer spend", money(Math.round(metrics.averageCustomerSpend))],
                  ].map(([label, value]) => (
                    <div key={label} className="metric">
                      <p>{label}</p>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                {metrics.customerRows.length > 0 && (
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead>
                        <tr>
                          <th>Highest-value customers</th>
                          <th>Mobile</th>
                          <th>Orders</th>
                          <th>Total spend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.customerRows.slice(0, 10).map((c) => (
                          <tr key={c.phone + c.name}>
                            <td>{c.name || "No name recorded"}</td>
                            <td>{c.phone}</td>
                            <td>{c.count}</td>
                            <td>{money(c.spend)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
          <section className="ai-insights" aria-busy={summary.isFetching}>
            <div className="ai-insights-head">
              <div>
                <p className="section-kicker">Written by Gemini from your order sheet</p>
                <h2 className="font-display text-3xl">AI Insights</h2>
              </div>
              <Button disabled={summary.isFetching} onClick={() => void summary.refetch()}>
                <Sparkles className={summary.isFetching ? "animate-pulse" : ""} />
                {summary.isFetching
                  ? "Generating…"
                  : backend?.insights
                    ? "Regenerate insights"
                    : "Generate AI Insights"}
              </Button>
            </div>
            {summary.isFetching ? (
              <p className="info-notice" role="status">
                Reading your orders and writing insights. This usually takes 10–30 seconds.
              </p>
            ) : !backend ? (
              <div role="alert" className="error-notice">
                {summary.data && !summary.data.success
                  ? summary.data.error
                  : "Unable to retrieve AI insights. Please try again."}
              </div>
            ) : (
              <>
                {hasFigures && (
                  <div className="metrics">
                    {[
                      ["Total orders", backend.total_orders ?? "Not provided"],
                      [
                        "Total revenue",
                        backend.total_revenue === null
                          ? "Not provided"
                          : money(backend.total_revenue),
                      ],
                      [
                        "Average order value",
                        backend.average_order_value === null
                          ? "Not provided"
                          : money(Math.round(backend.average_order_value)),
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="metric">
                        <p>{label}</p>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                )}
                {backend.status_counts.length > 0 && (
                  <div className="flex flex-wrap gap-3 items-center">
                    <span className="text-xs text-muted-foreground">Orders by status</span>
                    {backend.status_counts.map((s) => (
                      <span key={s.status} className="status-badge">
                        {s.status} · {s.count}
                      </span>
                    ))}
                  </div>
                )}
                {backend.popular_products.length > 0 && (
                  <div className="flex flex-wrap gap-3 items-center mt-3">
                    <span className="text-xs text-muted-foreground">Popular dishes</span>
                    {backend.popular_products.map((p) => (
                      <span key={p.name} className="status-badge">
                        {p.name} · {p.quantity}
                      </span>
                    ))}
                  </div>
                )}
                {backend.insights ? (
                  <article className="ai-insights-body">
                    <Markdown>{backend.insights}</Markdown>
                  </article>
                ) : (
                  <div className="empty-state">
                    <Sparkles />
                    <h3>No insights were returned</h3>
                    <p>
                      The restaurant service answered without any written insights. Try generating
                      them again.
                    </p>
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-3">
                  {generatedAt && `Generated ${whenText(generatedAt)}. `}AI-written from the
                  restaurant service’s own summary; its numbers can differ from the figures above,
                  which are calculated row by row from the order sheet.
                </p>
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
