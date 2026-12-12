import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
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
import { ordersQuery } from "@/lib/orders-query";
import { analytics } from "@/lib/analytics";
import { statuses, money, type Order, type OrderStatus } from "@/lib/menu";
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
  const { data, refetch, isFetching } = useSuspenseQuery(ordersQuery);
  const router = useRouter();
  const logout = useServerFn(signOutAdmin);
  const update = useServerFn(updateOrder);
  const [filter, setFilter] = useState("All Orders");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>("Order Placed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const orders = data.success ? data.orders : [];
  const metrics = analytics(orders);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const todays = orders.filter(
    (o) =>
      new Date(o.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === today,
  );
  const filtered = orders.filter(
    (o) =>
      (filter === "All Orders" || o.status === filter) &&
      `${o.order_id} ${o.customer_name} ${o.phone_number}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function save() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await update({ data: { order_id: selected.order_id, status: nextStatus } });
      if (response.success) {
        await refetch();
        setSelected(null);
      } else setError(response.error);
    } catch {
      setError("Unable to save this status. Please refresh and try again.");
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
              router.options.context.queryClient.removeQueries({ queryKey: ["admin-orders"] });
              await router.invalidate();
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
      {!data.success ? (
        <div className="error-notice" role="alert">
          {data.error}
          <p className="mt-2">
            No order data is displayed until the restaurant connection is ready.
          </p>
        </div>
      ) : (
        <>
          <div className="metrics">
            {[
              ["Total orders", metrics.totalOrders],
              ["Today’s orders", todays.length],
              ["Total revenue", money(metrics.revenue)],
              ["Today’s revenue", money(analytics(todays).revenue)],
              ["Average order value", money(metrics.average)],
              ["Unique customers", metrics.customers],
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
              <p className="section-subtitle">{filtered.length} orders · Newest first</p>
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
                  ? "Try another search or status."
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
                      "Customer",
                      "Date & time",
                      "Items",
                      "Instructions",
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
                    <tr key={o.order_id}>
                      <td>{o.order_id}</td>
                      <td>
                        {o.customer_name}
                        <div className="text-muted-foreground mt-1">{o.phone_number}</div>
                      </td>
                      <td>
                        {new Date(o.created_at).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>
                      <td>{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</td>
                      <td>{o.special_instructions || "—"}</td>
                      <td>{money(o.total_amount)}</td>
                      <td>
                        <span className="status-badge">{o.status}</span>
                      </td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelected(o);
                            setNextStatus(o.status);
                            setError("");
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
        <div className="overlay" onClick={() => !busy && setSelected(null)}>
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
                onClick={() => setSelected(null)}
              >
                <X />
              </Button>
            </div>
            <div className="cart-lines">
              <p className="text-xs text-muted-foreground my-5">{selected.order_id}</p>
              <h3 className="font-display text-3xl">{selected.customer_name}</h3>
              <p className="text-sm mt-2 mb-7">{selected.phone_number}</p>
              {selected.items.map((i) => (
                <div key={i.id} className="summary-row">
                  <span>
                    {i.quantity} × {i.name}
                  </span>
                  <span>{money(i.quantity * i.unit_price)}</span>
                </div>
              ))}
              <div className="summary-row">
                <strong>Total</strong>
                <strong>{money(selected.total_amount)}</strong>
              </div>
              <p className="text-sm mb-6">
                Instructions: {selected.special_instructions || "None"}
              </p>
              <label className="field">
                Order status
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
                {busy ? "Saving…" : "Save status"}
                <ArrowRight />
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
