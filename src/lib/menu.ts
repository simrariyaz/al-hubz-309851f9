import feast from "@/assets/arabic-feast.jpg.asset.json";
import hummus from "@/assets/hummus.jpg.asset.json";
import falafel from "@/assets/falafel.jpg.asset.json";
import bread from "@/assets/bread.jpg.asset.json";
import shawarma from "@/assets/shawarma.jpg.asset.json";
import mandi from "@/assets/mandi.jpg.asset.json";
import baklava from "@/assets/baklava.jpg.asset.json";
import grills from "@/assets/grills.jpg.asset.json";
export const heroImage = feast.url;
export const categories = [
  "All dishes",
  "Arabic Starters",
  "Grills",
  "Shawarma",
  "Rice & Mandi",
  "Platters",
  "Breads",
  "Desserts",
  "Beverages",
];
export type Dish = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  vegetarian: boolean;
  tag?: string;
};
export const menu: Dish[] = [
  {
    id: "hummus",
    name: "Classic Hummus",
    description: "Silky chickpeas, tahini, lemon & a drizzle of olive oil. Served with warm pita.",
    price: 180,
    category: "Arabic Starters",
    image: hummus.url,
    vegetarian: true,
    tag: "House favourite",
  },
  {
    id: "falafel",
    name: "Golden Falafel",
    description: "Crisp chickpea bites with fresh herbs, tahini sauce & a little crunch.",
    price: 160,
    category: "Arabic Starters",
    image: falafel.url,
    vegetarian: true,
  },
  {
    id: "chicken-mandi",
    name: "Chicken Mandi",
    description: "Slow-cooked, aromatic rice topped with tender, beautifully spiced chicken.",
    price: 350,
    category: "Rice & Mandi",
    image: mandi.url,
    vegetarian: false,
    tag: "Bestseller",
  },
  {
    id: "shawarma",
    name: "Chicken Shawarma",
    description: "Juicy grilled chicken, creamy garlic sauce & pickles wrapped in warm bread.",
    price: 150,
    category: "Shawarma",
    image: shawarma.url,
    vegetarian: false,
    tag: "Must try",
  },
  {
    id: "grilled-chicken",
    name: "Charcoal Chicken",
    description: "Smoky, flame-grilled chicken with our signature spices, garlic dip & salad.",
    price: 390,
    category: "Grills",
    image: grills.url,
    vegetarian: false,
  },
  {
    id: "mezze",
    name: "Al Hubz Mezze Platter",
    description: "A generous sharing spread of hummus, falafel, shakshuka & freshly baked pita.",
    price: 480,
    category: "Platters",
    image: feast.url,
    vegetarian: true,
    tag: "Made to share",
  },
  {
    id: "pita",
    name: "Fresh Pita Bread",
    description: "Soft, warm, oven-baked Arabic bread. The perfect companion to every meal.",
    price: 50,
    category: "Breads",
    image: bread.url,
    vegetarian: true,
  },
  {
    id: "baklava",
    name: "Pistachio Baklava",
    description: "Delicate layers of crisp pastry, pistachios & fragrant sweet syrup.",
    price: 180,
    category: "Desserts",
    image: baklava.url,
    vegetarian: true,
  },
];
export const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
export type CartLine = { id: string; quantity: number };
export const cartTotal = (cart: CartLine[]) =>
  cart.reduce(
    (sum, line) => sum + (menu.find((item) => item.id === line.id)?.price ?? 0) * line.quantity,
    0,
  );
export const statuses = [
  "Order Placed",
  "Order Confirmed",
  "Preparing",
  "Almost Ready",
  "Ready",
  "Completed",
  "Cancelled",
] as const;
export type OrderStatus = (typeof statuses)[number];
export type OrderItem = {
  id: string;
  name: string;
  unit_price: number | null;
  quantity: number | null;
};
/** One spreadsheet row, normalised. Blank sheet cells stay null/empty rather than being guessed. */
export type Order = {
  row: number;
  order_id: string;
  created_at: string;
  customer_name: string;
  phone_number: string;
  items: OrderItem[];
  /** True only when the sheet held item-level quantities and prices. */
  items_structured: boolean;
  items_text: string;
  subtotal: number | null;
  total_amount: number | null;
  status: string;
  special_instructions: string;
  last_updated: string;
};
export type TrackedOrder = {
  order_id: string;
  customer_name: string;
  status: string;
  total_amount: number | null;
};
export const isStatus = (value: string): value is OrderStatus =>
  (statuses as readonly string[]).includes(value);
