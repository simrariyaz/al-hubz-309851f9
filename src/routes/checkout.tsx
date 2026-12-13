import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, ShoppingBag, LoaderCircle } from "lucide-react";
import { SiteShell } from "@/components/restaurant/site-shell";
import { useCart } from "@/components/restaurant/cart-context";
import { Button } from "@/components/ui/button";
import { menu, money } from "@/lib/menu";
import { checkoutSchema } from "@/lib/orders.schema";
import { submitOrder } from "@/lib/restaurant.functions";
export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Al Hubz" },
      {
        name: "description",
        content: "Review your Arabic favourites and place your Al Hubz restaurant order.",
      },
      { property: "og:title", content: "Checkout — Al Hubz" },
      {
        property: "og:description",
        content: "Your favourite Arabic dishes, freshly made to order.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Checkout,
});
function Checkout() {
  const cart = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<{
    id: string;
    name: string;
    status: string;
    total: number;
    items: { name: string; quantity: number; price: number }[];
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const lock = useRef(false);
  const orderId = useRef("");
  const attempted = useRef(false);
  const call = useServerFn(submitOrder);
  async function place(e: React.FormEvent) {
    e.preventDefault();
    if (lock.current) return;
    if (!orderId.current)
      orderId.current = `AHZ-${crypto.randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
    const parsed = checkoutSchema.safeParse({
      order_id: orderId.current,
      customer_name: name,
      phone_number: phone,
      special_instructions: notes,
      items: cart.cart,
      ...(attempted.current ? { retry: true } : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your order details.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    attempted.current = true;
    try {
      const response = await call({ data: parsed.data });
      if (!response.success) {
        setError(response.error);
        return;
      }
      setConfirmation({
        id: response.order_id,
        name: parsed.data.customer_name,
        status: response.status,
        total: response.total,
        items: response.items,
      });
      orderId.current = "";
      attempted.current = false;
      cart.clear();
    } catch {
      setError(
        "The connection was interrupted. Your cart is safe — press Place order again and we will check whether your first attempt was received before sending it again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <SiteShell>
      <main className="container-page">
        <div className="content-page">
          {confirmation ? (
            <div className="tracking-form text-center">
              <CheckCircle2 className="text-olive mx-auto mb-5" size={48} />
              <h1 className="page-title">Your order is placed!</h1>
              <p className="section-subtitle">
                Thank you, {confirmation.name}. The kitchen has received your order.
              </p>
              <div className="my-7 flex justify-center items-center gap-3">
                <strong>{confirmation.id}</strong>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Copy order ID"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(confirmation.id);
                      setCopied(true);
                    } catch {
                      setError("Please select and copy your order ID.");
                    }
                  }}
                >
                  <Copy />
                </Button>
              </div>
              {copied && <p className="text-xs text-olive">Order ID copied</p>}
              <span className="status-badge">{confirmation.status}</span>
              <div className="my-6 text-left">
                {confirmation.items.map((i, index) => (
                  <div className="summary-row" key={index}>
                    <span>
                      {i.quantity} × {i.name}
                    </span>
                    <span>{money(i.quantity * i.price)}</span>
                  </div>
                ))}
                <div className="summary-row">
                  <strong>Total</strong>
                  <strong>{money(confirmation.total)}</strong>
                </div>
              </div>
              <p className="info-notice text-left">
                Keep your order ID. To follow your meal, open Track your order and enter this ID
                with the mobile number you just used.
              </p>
              <Button asChild className="w-full h-12">
                <Link to="/track" search={{ order: confirmation.id }}>
                  Track your order <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : cart.count === 0 ? (
            <div className="empty-state">
              <ShoppingBag />
              <h3>Your cart is empty</h3>
              <p>Find your favourites before checking out.</p>
              <Button asChild className="mt-6">
                <Link to="/">
                  Explore menu <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <Button asChild variant="ghost" className="mb-6 px-0">
                <Link to="/">
                  <ArrowLeft /> Back to menu
                </Link>
              </Button>
              <p className="section-kicker">Almost at the table</p>
              <h1 className="page-title">A delicious choice.</h1>
              <p className="section-subtitle">Just a few details, and we’ll take it from here.</p>
              <div className="form-layout">
                <form onSubmit={place}>
                  <h2 className="font-display text-3xl mb-6">Your details</h2>
                  <label className="field">
                    Your name
                    <input
                      required
                      minLength={2}
                      maxLength={80}
                      autoComplete="name"
                      placeholder="Full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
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
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Special instructions <span className="text-muted-foreground">(optional)</span>
                    <textarea
                      maxLength={1000}
                      placeholder="Allergies, preferences, or a little less spice…"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                  {error && (
                    <div role="alert" className="error-notice">
                      {error}
                      {orderId.current && (
                        <p className="mt-2">Order reference: {orderId.current}</p>
                      )}
                    </div>
                  )}
                  <Button disabled={busy} type="submit" className="w-full h-12">
                    {busy ? (
                      <>
                        <LoaderCircle className="animate-spin" /> Placing your order…
                      </>
                    ) : (
                      <>
                        Place order · {money(cart.total)} <ArrowRight />
                      </>
                    )}
                  </Button>
                </form>
                <section>
                  <h2 className="font-display text-3xl mb-4">
                    Your order <span className="text-muted-foreground">({cart.count})</span>
                  </h2>
                  {cart.cart.map((l) => {
                    const dish = menu.find((d) => d.id === l.id);
                    return dish ? (
                      <div className="cart-line" key={l.id}>
                        <img src={dish.image} alt={dish.name} />
                        <div className="cart-line-main">
                          <h3>{dish.name}</h3>
                          <p>
                            {l.quantity} × {money(dish.price)}
                          </p>
                        </div>
                        <strong className="text-sm">{money(dish.price * l.quantity)}</strong>
                      </div>
                    ) : null;
                  })}
                  <div className="cart-summary">
                    <div className="summary-row">
                      <span>Subtotal</span>
                      <span>{money(cart.total)}</span>
                    </div>
                    <div className="summary-row">
                      <strong>Total</strong>
                      <strong>{money(cart.total)}</strong>
                    </div>
                    <Button variant="outline" onClick={() => cart.setOpen(true)}>
                      Edit your cart
                    </Button>
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </main>
    </SiteShell>
  );
}
