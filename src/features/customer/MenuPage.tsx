"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconBag, IconBell, IconQr, IconReceipt, IconSearch, IconSparkle, IconStore, IconArrowRight } from "@/components/Icons";
import { DemoNotice, EmptyState, Logo, Skeleton } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { config } from "@/lib/config";
import { money } from "@/lib/format";
import { useMenu } from "@/lib/hooks";
import { CATEGORY_ORDER } from "@/lib/seed";
import { CartDrawer } from "./CartDrawer";
import { DishCard } from "./DishCard";
import { useCart } from "./useCart";

const rank = (c: string) => {
  const i = CATEGORY_ORDER.indexOf(c);
  return i === -1 ? 99 : i;
};

const STEPS = [
  { icon: <IconQr size={20} />, title: "Scan & browse", text: "Pick your dishes right from your phone." },
  { icon: <IconReceipt size={20} />, title: "Order & pay", text: "Cash at the counter or UPI in seconds." },
  { icon: <IconBell size={20} />, title: "Get alerted", text: `We ping you when it's ready at the ${config.pickupPoint}.` },
];

export default function MenuPage() {
  const { items, error } = useMenu();
  const cart = useCart(items);
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [active, setActive] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [table, setTable] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("table");
    if (t) setTable(t.slice(0, 12));
    setLastOrder(localStorage.getItem("st.lastOrder"));
    setDemo(getBackend().mode === "demo");
  }, []);

  const groups = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    const filtered = items.filter(
      (i) => (!vegOnly || i.is_veg) && (!q || `${i.name} ${i.description} ${i.category}`.toLowerCase().includes(q)),
    );
    const cats = Array.from(new Set(filtered.map((i) => i.category))).sort((a, b) => rank(a) - rank(b));
    return cats.map((category) => ({ category, items: filtered.filter((i) => i.category === category) }));
  }, [items, query, vegOnly]);

  // scroll-spy for the category tabs
  useEffect(() => {
    if (groups.length === 0) return;
    const sections = groups.map((g) => document.getElementById(`cat-${g.category}`)).filter((s): s is HTMLElement => !!s);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.getAttribute("data-cat") ?? "");
      },
      { rootMargin: "-150px 0px -60% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [groups]);

  const activeCat = active || groups[0]?.category || "";
  const dishCount = items?.filter((i) => i.is_available).length ?? 0;
  let runningIndex = 0;

  function jump(category: string) {
    setActive(category);
    document.getElementById(`cat-${category}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="diner">
      <section className="hero">
        <div className="hero__bg" />
        <div className="hero__shade" />
        <header className="hero__nav">
          <Logo light />
          {lastOrder && (
            <Link className="pill pill--glass" href={`/order/${lastOrder}`}>
              <IconReceipt size={16} /> My order <IconArrowRight size={14} />
            </Link>
          )}
        </header>

        <div className="hero__inner">
          <div className="hero__copy">
            <span className="eyebrow rise" style={{ animationDelay: "60ms" }}>
              <IconSparkle size={14} /> Scan · Order · Savour
              {table && <b>Table {table}</b>}
            </span>
            <h1 className="rise" style={{ animationDelay: "140ms" }}>
              Fresh from our kitchen, <em>straight to you.</em>
            </h1>
            <p className="rise" style={{ animationDelay: "220ms" }}>
              Order from your seat, follow your meal live, and pick it up hot from the {config.pickupPoint} the moment it&apos;s ready.
            </p>
            <div className="hero__chips rise" style={{ animationDelay: "300ms" }}>
              <span className="chip chip--glass"><i className="pulse-dot" /> Live order tracking</span>
              <span className="chip chip--glass">Cash or UPI</span>
              {dishCount > 0 && <span className="chip chip--glass">{dishCount} dishes today</span>}
            </div>
            <div className="rise" style={{ animationDelay: "380ms" }}>
              <button className="btn btn--primary btn--lg hero__cta" onClick={() => document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" })}>
                Explore the menu <IconArrowRight size={18} />
              </button>
            </div>
          </div>

          <ol className="hero__steps rise" style={{ animationDelay: "320ms" }}>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="hero__step-icon">{s.icon}</span>
                <div>
                  <strong>{i + 1}. {s.title}</strong>
                  <span>{s.text}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="sticky-bar">
        <div className="sticky-bar__row">
          <label className="search">
            <IconSearch size={18} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes, e.g. paneer" aria-label="Search the menu" />
          </label>
          <button className={`veg-toggle ${vegOnly ? "is-on" : ""}`} onClick={() => setVegOnly((v) => !v)} aria-pressed={vegOnly}>
            <span className="veg-dot veg-dot--veg" /> Veg only
          </button>
        </div>
        {groups.length > 0 && (
          <nav className="cat-tabs" aria-label="Menu categories">
            {groups.map((g) => (
              <button key={g.category} className={`cat-tab ${activeCat === g.category ? "is-on" : ""}`} onClick={() => jump(g.category)}>
                {g.category}
                <small>{g.items.length}</small>
              </button>
            ))}
          </nav>
        )}
      </div>

      <main id="menu" className="menu">
        {demo && <DemoNotice />}

        {error && (
          <div className="banner banner--error" role="alert">
            <strong>We couldn&apos;t load the menu.</strong> {error}
          </div>
        )}

        {!items && !error && (
          <div className="menu-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="dish dish--skeleton">
                <Skeleton className="sk-media" />
                <div className="dish__body">
                  <Skeleton style={{ width: "40%", height: 12 }} />
                  <Skeleton style={{ width: "75%", height: 18 }} />
                  <Skeleton style={{ width: "95%", height: 12 }} />
                  <Skeleton style={{ width: "60%", height: 12 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {items && groups.length === 0 && (
          <EmptyState
            icon={<IconSearch size={28} />}
            title="Nothing matches your search"
            text="Try a different keyword or turn off the veg filter."
            action={<button className="btn btn--soft" onClick={() => { setQuery(""); setVegOnly(false); }}>Clear filters</button>}
          />
        )}

        {groups.map((g) => (
          <section key={g.category} id={`cat-${g.category}`} data-cat={g.category} className="menu-section">
            <div className="menu-section__head">
              <h2>{g.category}</h2>
              <span>{g.items.length} {g.items.length === 1 ? "dish" : "dishes"}</span>
            </div>
            <div className="menu-grid">
              {g.items.map((item) => (
                <DishCard
                  key={item.id}
                  item={item}
                  index={runningIndex++}
                  qty={cart.qtys[item.id] ?? 0}
                  onAdd={() => cart.add(item.id)}
                  onDec={() => cart.dec(item.id)}
                />
              ))}
            </div>
          </section>
        ))}

        <footer className="diner-foot">
          <Logo size={30} />
          <p>Prices include no service charge. GST of 5% is added at checkout.</p>
          <Link href="/staff" className="diner-foot__staff"><IconStore size={16} /> Staff login</Link>
        </footer>
      </main>

      {cart.count > 0 && !cartOpen && (
        <div className="cartbar-wrap">
          <button className="cartbar" onClick={() => setCartOpen(true)}>
            <span className="cartbar__icon">
              <IconBag size={20} />
              <b key={cart.count}>{cart.count}</b>
            </span>
            <span className="cartbar__label">
              View cart
              <small>{cart.count} {cart.count === 1 ? "item" : "items"} · GST included</small>
            </span>
            <span className="cartbar__total">{money(cart.totals.total)} <IconArrowRight size={18} /></span>
          </button>
        </div>
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} cart={cart} table={table} />
    </div>
  );
}
