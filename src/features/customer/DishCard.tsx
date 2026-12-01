"use client";

import { useState } from "react";
import { IconMinus, IconPlus } from "@/components/Icons";
import { VegDot } from "@/components/ui";
import { money } from "@/lib/format";
import type { MenuItem } from "@/lib/types";

export function DishCard({
  item,
  qty,
  index,
  onAdd,
  onDec,
}: {
  item: MenuItem;
  qty: number;
  index: number;
  onAdd: () => void;
  onDec: () => void;
}) {
  const [broken, setBroken] = useState(false);

  return (
    <article className={`dish ${item.is_available ? "" : "dish--off"}`} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className="dish__media">
        {item.image_url && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image_url} alt={item.name} loading="lazy" onError={() => setBroken(true)} />
        ) : (
          <div className="dish__placeholder" aria-hidden="true">{item.name.charAt(0)}</div>
        )}
        {!item.is_available && <span className="dish__soldout">Sold out</span>}
        {qty > 0 && <span className="dish__qty-flag">{qty} in cart</span>}
      </div>

      <div className="dish__body">
        <div className="dish__meta">
          <VegDot veg={item.is_veg} />
          <span>{item.category}</span>
        </div>
        <h3 className="dish__name">{item.name}</h3>
        <p className="dish__desc">{item.description}</p>

        <div className="dish__foot">
          <span className="price">{money(item.price)}</span>
          {!item.is_available ? (
            <span className="dish__na">Unavailable</span>
          ) : qty === 0 ? (
            <button className="btn btn--add" onClick={onAdd} aria-label={`Add ${item.name}`}>
              <IconPlus size={16} /> Add
            </button>
          ) : (
            <div className="stepper" role="group" aria-label={`Quantity of ${item.name}`}>
              <button onClick={onDec} aria-label="Decrease quantity"><IconMinus size={16} /></button>
              <span key={qty} className="stepper__qty">{qty}</span>
              <button onClick={onAdd} aria-label="Increase quantity"><IconPlus size={16} /></button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
