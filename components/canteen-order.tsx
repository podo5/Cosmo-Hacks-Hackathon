"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Minus, Plus, RotateCcw, ShoppingBag, UtensilsCrossed } from "lucide-react";
import type { ActionResult } from "@/lib/types";
import { cn } from "./ui";

export type CanteenMenuRow = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: "breakfast" | "lunch" | "snacks" | "drinks";
  emoji: string;
  veg: boolean;
  photo?: string;
  ingredients?: string[];
  process?: string;
};

/** Dish photo with the item emoji as a graceful fallback if the CDN fails. */
function FoodPhoto({ item }: { item: CanteenMenuRow }) {
  const [failed, setFailed] = useState(false);

  if (!item.photo || failed) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-slate-50 to-slate-100">
        <span aria-hidden className="text-4xl">
          {item.emoji}
        </span>
        <span className="sr-only">No photo available</span>
      </div>
    );
  }

  return (
    <img
      src={item.photo}
      alt={item.name}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-300 hover:scale-105"
    />
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  all: "All",
  breakfast: "Breakfast",
  lunch: "Lunch",
  snacks: "Snacks",
  drinks: "Drinks",
};

function initialQuantities(items: CanteenMenuRow[], initial?: Record<string, number>) {
  const next: Record<string, number> = {};
  if (!initial) return next;
  for (const item of items) {
    const q = Math.floor(Number(initial[item.id]));
    if (Number.isFinite(q) && q > 0) next[item.id] = Math.min(10, q);
  }
  return next;
}

export function CanteenOrderForm({
  items,
  slots,
  action,
  initialQty,
  reorder,
}: {
  items: CanteenMenuRow[];
  slots: readonly string[];
  action: (fd: FormData) => Promise<ActionResult>;
  initialQty?: Record<string, number>;
  reorder?: boolean;
}) {
  const [qty, setQty] = useState<Record<string, number>>(() => initialQuantities(items, initialQty));
  const [category, setCategory] = useState("all");
  const [touched, setTouched] = useState(false);
  const didSubmit = useRef(false);

  const [state, formAction, pending] = useActionState(
    async (_prev: ActionResult, fd: FormData): Promise<ActionResult> => {
      const result = await action(fd);
      return result ?? { ok: true };
    },
    { ok: true } as ActionResult,
  );

  useEffect(() => {
    if (state.ok && didSubmit.current) {
      setQty({});
      didSubmit.current = false;
    }
  }, [state]);

  const change = (id: string, delta: number) =>
    setQty((prev) => {
      const next = Math.max(0, Math.min(10, (prev[id] ?? 0) + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      setTouched(false);
      return copy;
    });

  const lines = items.filter((i) => (qty[i.id] ?? 0) > 0).map((i) => ({ ...i, qty: qty[i.id] }));
  const total = lines.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = lines.reduce((sum, i) => sum + i.qty, 0);
  const cart = lines.map((i) => ({ itemId: i.id, qty: i.qty }));
  const visible = category === "all" ? items : items.filter((i) => i.category === category);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={cn(
                "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                category === key
                  ? "border-brand bg-brand text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {visible.map((item) => {
            const q = qty[item.id] ?? 0;
            return (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition",
                  q > 0 ? "border-blue-300 ring-1 ring-blue-100" : "border-slate-200",
                )}
              >
                <div className="relative h-36 w-full overflow-hidden bg-slate-100">
                  <FoodPhoto item={item} />
                  <span
                    aria-label={item.veg ? "Vegetarian" : "Non-vegetarian"}
                    className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm"
                  >
                    <span
                      className={cn(
                        "grid h-3 w-3 place-items-center rounded-sm border",
                        item.veg ? "border-emerald-600" : "border-rose-600",
                      )}
                    >
                      <span
                        className={cn("h-1 w-1 rounded-full", item.veg ? "bg-emerald-600" : "bg-rose-600")}
                      />
                    </span>
                    {item.veg ? "Veg" : "Non-veg"}
                  </span>
                  {q > 0 && (
                    <span className="absolute right-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                      {q} in cart
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <p className="text-sm font-bold text-navy">{item.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                    {item.description}
                  </p>

                  {item.ingredients?.length || item.process ? (
                    <details className="group mt-2 rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-1.5">
                      <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-brand [&::-webkit-details-marker]:hidden">
                        <ChevronDown className="h-3 w-3 shrink-0 transition group-open:rotate-180" />
                        Ingredients &amp; how it&apos;s made
                      </summary>
                      {item.ingredients?.length ? (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                          <span className="font-semibold text-slate-700">Ingredients: </span>
                          {item.ingredients.join(", ")}.
                        </p>
                      ) : null}
                      {item.process ? (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{item.process}</p>
                      ) : null}
                    </details>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="text-sm font-extrabold text-navy">₹{item.price}</span>
                    {q === 0 ? (
                      <button
                        type="button"
                        onClick={() => change(item.id, 1)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-blue-100"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 rounded-lg border border-slate-200 p-0.5">
                        <button
                          type="button"
                          aria-label={`Remove one ${item.name}`}
                          onClick={() => change(item.id, -1)}
                          className="grid h-6 w-6 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold">{q}</span>
                        <button
                          type="button"
                          aria-label={`Add one ${item.name}`}
                          onClick={() => change(item.id, 1)}
                          className="grid h-6 w-6 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        {reorder && lines.length > 0 ? (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-[11px] leading-relaxed text-blue-900">
            <RotateCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <span>
              <span className="font-bold">Previous order loaded.</span> These items are already in your cart —
              adjust quantities if you like, then place the order.
            </span>
          </div>
        ) : null}
        <form
          action={formAction}
          onSubmit={() => {
            didSubmit.current = true;
            setTouched(true);
          }}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-brand" />
            <h2 className="text-sm font-bold text-navy">Your order</h2>
            <div className="ml-auto flex items-center gap-2">
              {count > 0 && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-brand">
                  {count} item{count === 1 ? "" : "s"}
                </span>
              )}
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQty({});
                    setTouched(false);
                  }}
                  className="text-[10px] font-semibold text-slate-400 transition hover:text-rose-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <input type="hidden" name="cart" value={JSON.stringify(cart)} />

          {lines.length === 0 ? (
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
              Your cart is empty. Add something from the menu.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {lines.map((line) => (
                <div key={line.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-slate-700">
                    {line.qty} × {line.name}
                  </span>
                  <span className="font-bold text-navy">₹{line.price * line.qty}</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
                <span className="font-semibold text-slate-500">Total</span>
                <span className="font-extrabold text-navy">₹{total}</span>
              </div>
            </div>
          )}

          <label className="mt-3 block text-[11px] font-bold text-slate-500" htmlFor="pickupSlot">
            Pickup slot
          </label>
          <select
            id="pickupSlot"
            name="pickupSlot"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
            defaultValue={slots[1]}
          >
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>

          <label className="mt-3 block text-[11px] font-bold text-slate-500" htmlFor="note">
            Note for the kitchen (optional)
          </label>
          <input
            id="note"
            name="note"
            maxLength={300}
            placeholder="e.g. less spicy"
            className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-700 placeholder:text-slate-400"
          />

          <button
            disabled={pending || lines.length === 0}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-40"
          >
            {pending ? "Placing order…" : `Place order · ₹${total}`}
          </button>

          {state.error ? (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
              {state.error}
            </p>
          ) : null}
          {touched && state.ok && lines.length === 0 ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" /> Order placed — collect it at your pickup slot.
            </p>
          ) : null}
          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
            <UtensilsCrossed className="mt-0.5 h-3 w-3 shrink-0" />
            Pay at the counter when you collect. Show your order QR code.
          </p>
        </form>
      </aside>
    </div>
  );
}
