import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  LockKeyhole,
  ArrowRight,
  RefreshCw,
  LogOut,
  Eye,
  EyeOff,
  Search,
  LoaderCircle,
  X,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkAdmin, signInAdmin, signOutAdmin, updateOrder } from "@/lib/restaurant.functions";
import { ordersQuery, ORDERS_POLL_MS } from "@/lib/orders-query";
import { analytics, istDay } from "@/lib/analytics";
import { amountText, itemsText, whenText } from "@/lib/format";
import { statuses, money, isStatus, type OrderStatus } from "@/lib/menu";
export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Restaurant Dashboard — Al Hubz" },
      {
        name: "description",
        content: "Secure staff access to Al Hubz restaurant orders and operations.",
      },
      { property: "og:title", content: "Restaurant Dashboard — Al Hubz" },
      { property: "og:description", content: "Al Hubz staff order management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  loader: async ({ context }) => {
    const auth = await checkAdmin();
    if (auth.authenticated) await context.queryClient.ensureQueryData(ordersQuery);
    return auth;
  },
  component: Admin,
});
function Admin() {
  const { authenticated } = Route.useLoaderData();
  return authenticated ? <Dashboard /> : <Login />;
}
function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const call = useServerFn(signInAdmin);
  const router = useRouter();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await call({ data: { username, password } });
      if (result.success) {
        setPassword("");
        router.options.context.queryClient.removeQueries({ queryKey: ["admin-orders"] });
        await router.invalidate();
      } else setError(result.error);
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-login">
      <LockKeyhole className="text-primary mb-6" size={30} />
      <p className="section-kicker">For the Al Hubz team</p>
      <h1 className="page-title">Welcome back.</h1>
      <p className="section-subtitle mb-8">Sign in to take care of every table.</p>
      <form onSubmit={submit}>
        <label className="field">
          Username
          <input
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Your username"
          />
        </label>
        <label className="field">
          Password
          <div className="relative mt-2">
            <input
              required
              type={show ? "text" : "password"}
              autoComplete="current-password"
              className="pr-12"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-2"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </Button>
          </div>
        </label>
        {error && (
          <div role="alert" className="error-notice">
            {error}
          </div>
        )}
        <Button disabled={busy} className="w-full h-12" type="submit">
          {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <Link to="/" className="block text-center text-xs text-muted-foreground mt-6">
        Back to the restaurant
      </Link>
    </section>
  );
}
function Dashboard() {
  const { data, refetch, isFetching } = useSuspenseQuery({
    ...ordersQuery,
    refetchInterval: ORDERS_POLL_MS,
  });
  const router = useRouter();
  const logout = useServerFn(signOutAdmin);
  const update = useServerFn(updateOrder);
  const [filter, setFilter] = useState("All Orders");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [selectedRow, setSelectedRow] = useState<number | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>("Order Placed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fresh, setFresh] = useState<number[]>([]);
  const known = useRef<Set<number> | null>(null);
  // The check time differs between server render and browser, so it is shown only once mounted.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const orders = data.success ? data.orders : [];
  const expired = !data.success && data.unauthorized;
  async function leave() {
    router.options.context.queryClient.removeQueries({ queryKey: ["admin-orders"] });
    router.options.context.queryClient.removeQueries({ queryKey: ["admin-analytics-summary"] });
    await router.invalidate();
  }
  useEffect(() => {
    if (expired) void leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);
  // Point out orders that arrived since the dashboard was opened.
  useEffect(() => {
    if (!data.success) return;
    const rows = data.orders.map((o) => o.row);
    if (known.current) {
      const arrived = rows.filter((r) => !known.current?.has(r));
      if (arrived.length) {
        setFresh((f) => [...f, ...arrived]);
        setNotice(
          arrived.length === 1
            ? "A new order has arrived."
            : `${arrived.length} new orders have arrived.`,
        );
      }
    }
    known.current = new Set(rows);
  }, [data]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const metrics = analytics(orders);
  const today = istDay(new Date());
  const todays = orders.filter((o) => istDay(o.created_at) === today);
  const todayMetrics = analytics(todays, orders);
  const term = search.trim().toLowerCase();
  const filtered = orders.filter(
    (o) =>
      (filter === "All Orders" || o.status === filter) &&
      (!date || istDay(o.created_at) === date) &&
      `${o.order_id} ${o.customer_name} ${o.phone_number}`.toLowerCase().includes(term),
  );
  const selected =
    selectedRow === null ? null : (orders.find((o) => o.row === selectedRow) ?? null);
  const sameId = selected?.order_id
    ? orders.filter((o) => o.order_id === selected.order_id).length
    : 0;
  async function save() {
    if (!selected || !selected.order_id || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await update({ data: { order_id: selected.order_id, status: nextStatus } });
      if (response.success) {
        await refetch();
        setNotice(`Order ${selected.order_id} is now “${nextStatus}”.`);
        setSelectedRow(null);
      } else if (response.unauthorized) {
        await leave();
      } else setError(`${response.error} The order is still “${selected.status}”.`);
    } catch {
      setError(
        `Unable to save this status. The order is still “${selected.status}”. Please try again.`,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-heading">
        <div>
          <p className="section-kicker">Al Hubz · Restaurant operations</p>
          <h1 className="page-title">Today at a glance.</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw className={isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
          <Button
            variant="ghost"
            onClick={async () => {
              await logout();
              await leave();
            }}
          >
            <LogOut />
            Logout
          </Button>
        </div>
      </div>
      <nav className="admin-tabs">
        <Button variant="default">Orders</Button>
        <Button variant="ghost" asChild>
          <Link to="/admin/analytics">Analytics</Link>
        </Button>
      </nav>
      {notice && (
        <div role="status" className="success-notice">
          {notice}
        </div>
      )}
      {!data.success ? (
        <div className="error-notice" role="alert">
          {data.error}
          <p className="mt-2">
            No order data is shown until the restaurant service answers. This page keeps trying
            every 15 seconds.
          </p>
        </div>
      ) : (
        <>
          <div className="metrics four">
            {[
              ["Total orders", metrics.totalOrders],
              ["Today’s orders", todayMetrics.totalOrders],
              ["Total revenue", money(metrics.revenue)],
              ["Today’s revenue", money(todayMetrics.revenue)],
              ["Average order value", money(Math.round(metrics.average))],
              ["Pending orders", metrics.pending],
              ["Being prepared", metrics.preparing],
              ["Completed orders", metrics.completed],
            ].map(([label, value]) => (
              <div className="metric" key={label}>
                <p>{label}</p>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="section-heading">
            <div>
              <h2 className="text-3xl font-display">Incoming orders</h2>
              <p className="section-subtitle">
                {filtered.length} of {orders.length} orders · Newest first · Updates automatically
                every 15 seconds
                {mounted &&
                  ` · Last checked ${new Date(data.fetched_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}`}
              </p>
            </div>
            <label className="search-field">
              <Search />
              <input
                aria-label="Search orders"
                placeholder="Order ID, name or mobile…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="filter-row">
            <label>
              Order date
              <input
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <Button
              size="sm"
              variant={date === today ? "default" : "outline"}
              onClick={() => setDate(today)}
            >
              Today
            </Button>
            {date && (
              <Button size="sm" variant="ghost" onClick={() => setDate("")}>
                <X /> All dates
              </Button>
            )}
          </div>
          <nav className="category-tabs">
            {["All Orders", ...statuses].map((s) => (
              <Button
                key={s}
                size="sm"
                variant={s === filter ? "default" : "ghost"}
                onClick={() => setFilter(s)}
              >
                {s === "Order Placed" ? "New Orders" : s}
              </Button>
            ))}
          </nav>
          {filtered.length === 0 ? (
            <div className="empty-state">
              <ClipboardList />
              <h3>{orders.length ? "No matching orders" : "A fresh start"}</h3>
              <p>
                {orders.length
                  ? "Try another search, date or status."
                  : "New orders will appear here once customers place them."}
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="orders-table">
                <thead>
                  <tr>
                    {[
                      "Order ID",
                      "Date & time",
                      "Customer",
                      "Items",
                      "Instructions",
                      "Subtotal",
                      "Total",
                      "Status",
                      "Actions",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => (
                    <tr key={o.row} className={fresh.includes(o.row) ? "is-new" : undefined}>
                      <td>{o.order_id || "No ID recorded"}</td>
                      <td>{whenText(o.created_at)}</td>
                      <td>
                        {o.customer_name || "—"}
                        <div className="text-muted-foreground mt-1">{o.phone_number}</div>
                      </td>
                      <td>{itemsText(o)}</td>
                      <td>{o.special_instructions || "—"}</td>
                      <td>{amountText(o.subtotal)}</td>
                      <td>{amountText(o.total_amount)}</td>
                      <td>
                        <span className="status-badge">{o.status || "No status"}</span>
                      </td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedRow(o.row);
                            setNextStatus(isStatus(o.status) ? o.status : "Order Placed");
                            setError("");
                            setFresh((f) => f.filter((r) => r !== o.row));
                          }}
                        >
                          <Eye />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {selected && (
        <div className="overlay" onClick={() => !busy && setSelectedRow(null)}>
          <section
            className="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Order details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-head">
              <h2>Order details</h2>
              <Button
                variant="ghost"
                size="icon"
                disabled={busy}
                aria-label="Close order"
                onClick={() => setSelectedRow(null)}
              >
                <X />
              </Button>
            </div>
            <div className="cart-lines">
              <p className="text-xs text-muted-foreground my-5">
                {selected.order_id || "No order ID recorded"} · Sheet row {selected.row}
              </p>
              <h3 className="font-display text-3xl">
                {selected.customer_name || "No name recorded"}
              </h3>
              <p className="text-sm mt-2">{selected.phone_number || "No phone recorded"}</p>
              <p className="text-xs text-muted-foreground mt-2 mb-7">
                Placed {whenText(selected.created_at)} · Updated {whenText(selected.last_updated)}
              </p>
              {selected.items.length === 0 && (
                <p className="info-notice">No items were recorded for this order.</p>
              )}
              {selected.items.map((i, index) => (
                <div key={index} className="summary-row">
                  <span>{i.quantity === null ? i.name : `${i.quantity} × ${i.name}`}</span>
                  <span>
                    {i.quantity !== null && i.unit_price !== null
                      ? money(i.quantity * i.unit_price)
                      : ""}
                  </span>
                </div>
              ))}
              {selected.items.length > 0 && !selected.items_structured && (
                <p className="info-notice">
                  Only dish names were saved for this order, so quantities and item prices are not
                  available.
                </p>
              )}
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{amountText(selected.subtotal)}</span>
              </div>
              <div className="summary-row">
                <strong>Total</strong>
                <strong>{amountText(selected.total_amount)}</strong>
              </div>
              <p className="text-sm mb-6">
                Instructions: {selected.special_instructions || "None"}
              </p>
              <p className="text-sm mb-3">
                Current status:{" "}
                <span className="status-badge">{selected.status || "No status"}</span>
              </p>
              {!selected.order_id ? (
                <p className="info-notice">
                  This row has no order ID, so its status can only be changed in the spreadsheet.
                </p>
              ) : (
                <>
                  {sameId > 1 && (
                    <p className="info-notice">
                      {sameId} rows share this order ID. A status change is applied by order ID, so
                      check the spreadsheet if the wrong row changes.
                    </p>
                  )}
                  <label className="field">
                    Change status to
                    <select
                      className="mt-2"
                      value={nextStatus}
                      onChange={(e) => {
                        const status = statuses.find((s) => s === e.target.value);
                        if (status) setNextStatus(status);
                      }}
                    >
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {error && (
                    <div role="alert" className="error-notice">
                      {error}
                    </div>
                  )}
                  <Button
                    disabled={busy || nextStatus === selected.status}
                    className="w-full h-12"
                    onClick={save}
                  >
                    {busy ? <LoaderCircle className="animate-spin" /> : null}
                    {busy ? "Saving…" : "Save status"}
                    {!busy && <ArrowRight />}
                  </Button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
