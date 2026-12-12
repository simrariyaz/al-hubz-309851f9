import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Leaf, Flame, Heart, Search, Plus, Minus, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteShell } from "@/components/restaurant/site-shell";
import { useCart } from "@/components/restaurant/cart-context";
import { menu, categories, heroImage, money } from "@/lib/menu";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Al Hubz — Authentic Arabic Cuisine & Fresh Flavours" },
      {
        name: "description",
        content:
          "Discover Al Hubz: Arabic mezze, charcoal grills, shawarma and fragrant mandi. Browse our menu and order fresh favourites.",
      },
      { property: "og:title", content: "Al Hubz — The Heart of Arabic Cuisine" },
      {
        property: "og:description",
        content:
          "A little tradition. A lot of flavour. Discover our Arabic menu and order your favourites.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const [category, setCategory] = useState("All dishes");
  const [search, setSearch] = useState("");
  const cart = useCart();
  const dishes = menu.filter(
    (d) =>
      (category === "All dishes" || category === d.category) &&
      `${d.name} ${d.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <SiteShell>
      <section className="hero">
        <img
          className="hero-photo"
          src={heroImage}
          alt="Fresh Arabic mezze spread with hummus, falafel, shakshuka and pita bread"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="eyebrow">Rooted in tradition. Served with love.</span>
          <h1>
            Al Hubz.
            <br />
            <em>A taste of home.</em>
          </h1>
          <p className="hero-description">
            From our warm bread to our charcoal grills,
            <br className="hidden sm:block" /> discover the generous soul of Arabic cuisine.
          </p>
          <div className="hero-buttons">
            <Button asChild size="lg" className="h-11">
              <a href="#menu">
                Explore Menu <ArrowRight />
              </a>
            </Button>
            <Button asChild variant="outline" className="hero-outline h-11">
              <a href="#our-story">Our Story</a>
            </Button>
          </div>
          <span className="hero-note">
            <UtensilsCrossed size={13} /> Freshly prepared. Thoughtfully spiced. Always authentic.
          </span>
        </div>
        <div className="hero-stamp">
          <small>FRESHLY MADE</small>
          <span>الخبز</span>
          <small>WITH LOVE</small>
        </div>
      </section>
      <div className="benefits">
        <span>
          <Leaf /> Fresh, quality ingredients
        </span>
        <span>
          <Flame /> Authentic Arabic recipes
        </span>
        <span>
          <Heart /> Made with love, served with warmth
        </span>
      </div>
      <main id="menu" className="container-page menu-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Something for every craving</p>
            <h2>Our menu, your favourites.</h2>
            <p className="section-subtitle">
              Gather around. There’s something delicious for everyone.
            </p>
          </div>
          <label className="search-field">
            <Search />
            <input
              aria-label="Search dishes"
              placeholder="Search for a dish…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
        <nav className="category-tabs" aria-label="Food categories">
          {categories.map((c) => (
            <Button
              key={c}
              variant={category === c ? "default" : "ghost"}
              size="sm"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {c}
            </Button>
          ))}
        </nav>
        <div className="menu-meta">
          <span>{dishes.length} dishes to fall in love with</span>
          <span className="veg-key">
            <i className="veg-dot" /> Vegetarian <i className="veg-dot nonveg ml-2" />{" "}
            Non-vegetarian
          </span>
        </div>
        {dishes.length > 0 ? (
          <div className="dish-grid">
            {dishes.map((d) => {
              const quantity = cart.cart.find((l) => l.id === d.id)?.quantity ?? 0;
              return (
                <article className="dish-card" key={d.id}>
                  <div className="dish-image-wrap">
                    <img className="dish-image" src={d.image} alt={d.name} loading="lazy" />
                    {d.tag && <span className="dish-tag">{d.tag}</span>}
                  </div>
                  <div className="dish-body">
                    <h3 className="dish-name">
                      <i className={`veg-dot ${d.vegetarian ? "" : "nonveg"}`} />
                      {d.name}
                    </h3>
                    <p className="dish-description">{d.description}</p>
                    <div className="dish-bottom">
                      <span className="dish-price">{money(d.price)}</span>
                      {quantity === 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-primary"
                          aria-label={`Add ${d.name} to cart`}
                          onClick={() => cart.change(d.id, 1)}
                        >
                          Add <Plus size={13} />
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Decrease ${d.name}`}
                            onClick={() => cart.change(d.id, -1)}
                          >
                            <Minus />
                          </Button>
                          <span className="text-xs w-4 text-center">{quantity}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={quantity >= 50}
                            aria-label={`Increase ${d.name}`}
                            onClick={() => cart.change(d.id, 1)}
                          >
                            <Plus />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <UtensilsCrossed />
            <h3>{search ? "No dishes found" : "Something new is brewing"}</h3>
            <p>
              {search
                ? "Try a different dish or category."
                : "Our beverage selection will be available soon."}
            </p>
            <Button
              variant="outline"
              className="mt-5"
              onClick={() => {
                setCategory("All dishes");
                setSearch("");
              }}
            >
              View all dishes
            </Button>
          </div>
        )}
      </main>
      <section id="our-story" className="story-section">
        <div className="container-page story-inner">
          <div>
            <p className="section-kicker">Bread. Tradition. Togetherness.</p>
            <h2>
              A warm welcome,
              <br />
              in every bite.
            </h2>
          </div>
          <p>
            Al Hubz means “bread” — the simple, generous heart of a shared meal. Our kitchen
            celebrates the flavours of Arabia, from fragrant spices and smoky grills to mezze made
            for passing around the table.
            <br />
            <br />
            Pull up a chair. You’re one of the family.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
