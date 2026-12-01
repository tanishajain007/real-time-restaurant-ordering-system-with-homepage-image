"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { IconEdit, IconPlus, IconSearch, IconStore, IconWarning } from "@/components/Icons";
import { useToast } from "@/components/ToastProvider";
import { EmptyState, Modal, Skeleton, Spinner, VegDot } from "@/components/ui";
import { getBackend } from "@/lib/backend";
import { money } from "@/lib/format";
import { errMsg, useMenu } from "@/lib/hooks";
import type { MenuItem } from "@/lib/types";

const BLANK = { name: "", description: "", price: "", category: "Mains", is_veg: true, image_url: "", is_available: true };

export function MenuManager() {
  const toast = useToast();
  const { items, error, reload } = useMenu();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [pending, setPending] = useState<Record<string, Partial<MenuItem>>>({});

  const view = useMemo(() => (items ?? []).map((i) => ({ ...i, ...pending[i.id] })), [items, pending]);
  const filtered = view.filter((i) => `${i.name} ${i.category}`.toLowerCase().includes(q.trim().toLowerCase()));
  const categories = Array.from(new Set(view.map((i) => i.category)));

  async function patch(item: MenuItem, change: Partial<MenuItem>, message: string) {
    setPending((p) => ({ ...p, [item.id]: { ...p[item.id], ...change } }));
    try {
      await getBackend().saveMenuItem({ ...item, ...change });
      await reload();
      toast.push({ title: item.name, message, tone: "success", duration: 2800 });
    } catch (e) {
      toast.push({ title: "Couldn't save changes", message: errMsg(e), tone: "error" });
    } finally {
      setPending((p) => {
        const next = { ...p };
        delete next[item.id];
        return next;
      });
    }
  }

  return (
    <section className="panel">
      <div className="filters">
        <label className="search search--staff">
          <IconSearch size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu items" aria-label="Search menu" />
        </label>
        <span className="filters__spacer" />
        <button className="btn btn--primary" onClick={() => setEditing("new")}><IconPlus size={16} /> Add menu item</button>
      </div>

      {error && <div className="banner banner--error" role="alert">{error}</div>}

      {!items && !error ? (
        <div className="panel__pad">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} style={{ height: 72, marginBottom: 10, borderRadius: 14 }} />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<IconStore size={28} />} title="No menu items" text="Add your first dish to get started." action={<button className="btn btn--primary" onClick={() => setEditing("new")}>Add menu item</button>} />
      ) : (
        <ul className="menu-admin">
          {filtered.map((item) => (
            <li key={item.id} className={`menu-row ${item.is_available ? "" : "is-off"}`}>
              <div className="menu-row__thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {item.image_url ? <img src={item.image_url} alt="" loading="lazy" /> : <span>{item.name.charAt(0)}</span>}
              </div>
              <div className="menu-row__info">
                <strong><VegDot veg={item.is_veg} /> {item.name}</strong>
                <small>{item.category}</small>
              </div>
              <PriceEditor price={item.price} onSave={(price) => patch(item, { price }, `Price updated to ${money(price)}`)} />
              <label className="switch" title={item.is_available ? "Available — tap to hide" : "Hidden — tap to show"}>
                <input type="checkbox" checked={item.is_available} onChange={(e) => patch(item, { is_available: e.target.checked }, e.target.checked ? "Now available" : "Marked as sold out")} />
                <span className="switch__track"><i /></span>
                <span className="switch__label">{item.is_available ? "Available" : "Sold out"}</span>
              </label>
              <button className="icon-btn" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}><IconEdit size={18} /></button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ItemForm
          item={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={async (name, created) => {
            setEditing(null);
            await reload();
            toast.push({ title: created ? "Menu item added" : "Menu item updated", message: name, tone: "success" });
          }}
        />
      )}
    </section>
  );
}

function PriceEditor({ price, onSave }: { price: number; onSave: (price: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(price));

  useEffect(() => setValue(String(price)), [price]);

  function commit() {
    setEditing(false);
    const n = Number(value);
    if (Number.isFinite(n) && n >= 0 && n !== price) onSave(Math.round(n * 100) / 100);
    else setValue(String(price));
  }

  return editing ? (
    <span className="price-edit is-editing">
      <span>₹</span>
      <input
        autoFocus
        type="number"
        min={0}
        step="1"
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setValue(String(price));
            setEditing(false);
          }
        }}
        aria-label="Price"
      />
    </span>
  ) : (
    <button className="price-edit" onClick={() => setEditing(true)} title="Click to edit price">
      {money(price)} <IconEdit size={14} />
    </button>
  );
}

function ItemForm({ item, categories, onClose, onSaved }: { item: MenuItem | null; categories: string[]; onClose: () => void; onSaved: (name: string, created: boolean) => void }) {
  const [form, setForm] = useState(
    item ? { name: item.name, description: item.description, price: String(item.price), category: item.category, is_veg: item.is_veg, image_url: item.image_url ?? "", is_available: item.is_available } : BLANK,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = <K extends keyof typeof BLANK>(k: K, v: (typeof BLANK)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const price = Number(form.price);
    if (form.name.trim().length < 2) return setError("Please enter a dish name");
    if (!form.category.trim()) return setError("Please choose a category");
    if (!Number.isFinite(price) || price < 0 || form.price === "") return setError("Enter a valid price");
    setBusy(true);
    setError("");
    try {
      await getBackend().saveMenuItem({
        id: item?.id,
        name: form.name,
        description: form.description,
        price: Math.round(price * 100) / 100,
        category: form.category,
        is_veg: form.is_veg,
        image_url: form.image_url.trim() || null,
        is_available: form.is_available,
      });
      onSaved(form.name.trim(), !item);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? "Edit menu item" : "Add menu item"} size="md">
      <form className="modal__form" onSubmit={submit} noValidate>
        <label className="field">
          <span>Name</span>
          <input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Tandoori Broccoli" autoFocus />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea className="input textarea" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="A short, appetising description" />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Price (₹)</span>
            <input className="input" type="number" min={0} step="1" inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="249" />
          </label>
          <label className="field">
            <span>Category</span>
            <input className="input" list="menu-categories" value={form.category} onChange={(e) => set("category", e.target.value)} />
            <datalist id="menu-categories">{Array.from(new Set(["Starters", "Mains", "Desserts", "Drinks", ...categories])).map((c) => <option key={c} value={c} />)}</datalist>
          </label>
        </div>
        <label className="field">
          <span>Image URL <small>(optional)</small></span>
          <input className="input" value={form.image_url} onChange={(e) => set("image_url", e.target.value)} placeholder="https://… or /menu/dish.jpg" />
        </label>
        <div className="field-row">
          <div className="field">
            <span>Type</span>
            <div className="segmented segmented--full">
              <button type="button" className={form.is_veg ? "is-on" : ""} onClick={() => set("is_veg", true)}><span className="veg-dot veg-dot--veg" /> Veg</button>
              <button type="button" className={!form.is_veg ? "is-on" : ""} onClick={() => set("is_veg", false)}><span className="veg-dot veg-dot--non" /> Non-veg</button>
            </div>
          </div>
          <div className="field">
            <span>Availability</span>
            <label className="switch switch--box">
              <input type="checkbox" checked={form.is_available} onChange={(e) => set("is_available", e.target.checked)} />
              <span className="switch__track"><i /></span>
              <span className="switch__label">{form.is_available ? "Available" : "Sold out"}</span>
            </label>
          </div>
        </div>
        {error && <p className="form-error" role="alert"><IconWarning size={16} /> {error}</p>}
        <div className="modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" disabled={busy}>{busy ? <><Spinner /> Saving…</> : item ? "Save changes" : "Add item"}</button>
        </div>
      </form>
    </Modal>
  );
}
