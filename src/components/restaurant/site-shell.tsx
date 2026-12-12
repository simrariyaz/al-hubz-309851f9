import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ShoppingBag, MapPin, Minus, Plus, X, ArrowRight, Trash2, Wheat, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { menu, money } from "@/lib/menu";
import { useCart } from "./cart-context";
export function Brand() {
  return (
    <Link to="/" className="brand">
      <span className="brand-mark">
        <Wheat size={25} strokeWidth={1.2} />
      </span>
      <span>
        <span className="brand-name">
          AL HUBZ <span className="text-primary text-lg">الخبز</span>
        </span>
        <span className="brand-subtitle block">The heart of Arabic cuisine</span>
      </span>
    </Link>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const cart = useCart();
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <>
      <div className="announcement">
        <Leaf size={11} /> A little tradition. A lot of flavour. Made fresh, always.
      </div>
      <header className="container-page site-header">
        <Brand />
        <nav className="desktop-nav">
          <Link to="/" className={path === "/" ? "active" : ""}>
            Our Menu
          </Link>
          <a href="/#our-story">Our Story</a>
          <Link to="/track" search={{ order: "" }} className={path === "/track" ? "active" : ""}>
            Track Order
          </Link>
          <a href="/#contact">Contact</a>
        </nav>
        <div className="header-actions">
          <Button onClick={() => cart.setOpen(true)} aria-label={`Open cart, ${cart.count} items`}>
            <ShoppingBag /> <span className="hidden sm:inline">Your Cart</span>
            <span className="cart-count">{cart.count}</span>
          </Button>
        </div>
      </header>
      {children}
      <footer id="contact" className="container-page footer">
        <Brand />
        <span>Good food. Warm company. Al Hubz.</span>
        <div className="flex gap-5">
          <Link to="/track" search={{ order: "" }}>
            Track order
          </Link>
          <Link to="/admin">Staff access</Link>
        </div>
        <nav className="mobile-nav">
          <a href="/#our-story">Our story</a>
          <a href="/#menu">Menu</a>
        </nav>
      </footer>
      {cart.open && <CartDrawer />}
    </>
  );
}
function CartDrawer() {
  const cart = useCart();
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") cart.setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener("keydown", close);
    };
  }, [cart.setOpen]);
  return (
    <div className="overlay" onClick={() => cart.setOpen(false)}>
      <section
        className="cart-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head">
          <h2>
            Your cart <span className="text-muted-foreground text-lg">({cart.count})</span>
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close cart"
            onClick={() => cart.setOpen(false)}
          >
            <X />
          </Button>
        </div>
        <div className="cart-lines">
          {cart.cart.length === 0 ? (
            <div className="empty-state">
              <ShoppingBag />
              <h3>A table full of possibilities</h3>
              <p>Your cart is waiting for something delicious.</p>
              <Button className="mt-6" onClick={() => cart.setOpen(false)}>
                Explore the menu <ArrowRight />
              </Button>
            </div>
          ) : (
            cart.cart.map((line) => {
              const dish = menu.find((d) => d.id === line.id);
              if (!dish) return null;
              return (
                <div className="cart-line" key={line.id}>
                  <img src={dish.image} alt={dish.name} />
                  <div className="cart-line-main">
                    <h3>{dish.name}</h3>
                    <p>{money(dish.price)}</p>
                    <div className="quantity">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Decrease ${dish.name}`}
                        onClick={() => cart.change(line.id, -1)}
                      >
                        <Minus />
                      </Button>
                      <span>{line.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Increase ${dish.name}`}
                        disabled={line.quantity >= 50}
                        onClick={() => cart.change(line.id, 1)}
                      >
                        <Plus />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <span className="text-sm">{money(dish.price * line.quantity)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${dish.name}`}
                      onClick={() => cart.remove(line.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
        {cart.cart.length > 0 && (
          <div className="cart-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{money(cart.total)}</strong>
            </div>
            <div className="summary-row">
              <span>Total</span>
              <strong>{money(cart.total)}</strong>
            </div>
            <Button asChild className="w-full h-12">
              <Link to="/checkout" onClick={() => cart.setOpen(false)}>
                Continue to checkout <ArrowRight />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
