import { createContext, useContext, useState, type ReactNode } from "react";
import { type CartLine, cartTotal } from "@/lib/menu";
type CartContextType = {
  cart: CartLine[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  change: (id: string, delta: number) => void;
  remove: (id: string) => void;
  clear: () => void;
};
const CartContext = createContext<CartContextType | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const change = (id: string, delta: number) =>
    setCart((lines) => {
      const found = lines.find((l) => l.id === id);
      if (!found) return delta > 0 ? [...lines, { id, quantity: Math.min(delta, 50) }] : lines;
      return lines
        .map((l) => (l.id === id ? { ...l, quantity: Math.min(50, l.quantity + delta) } : l))
        .filter((l) => l.quantity > 0);
    });
  return (
    <CartContext.Provider
      value={{
        cart,
        count: cart.reduce((n, l) => n + l.quantity, 0),
        total: cartTotal(cart),
        open,
        setOpen,
        change,
        remove: (id) => setCart((lines) => lines.filter((l) => l.id !== id)),
        clear: () => setCart([]),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("Cart provider missing");
  return cart;
}
