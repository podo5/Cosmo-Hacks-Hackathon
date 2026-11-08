import type { CanteenItem, CanteenOrderLine } from "./types";
import { cleanText } from "./validation";

/** Shared canteen constants. Kept out of the "use server" actions module. */
export const CANTEEN_PICKUP_SLOTS = [
  "Break 10:40 – 11:00",
  "Lunch 12:40 – 1:00",
  "Lunch 1:00 – 1:20",
  "Lunch 1:20 – 1:40",
  "After school 3:40 – 4:00",
] as const;

export type PricedCart =
  { ok: true; lines: CanteenOrderLine[]; total: number } | { ok: false; error: string };

/**
 * Parse and price a cart entirely on the server. Client-supplied prices are
 * ignored; quantities are clamped; unavailable/unknown items are rejected.
 */
export function priceCart(menu: CanteenItem[], rawCart: unknown): PricedCart {
  let parsed: unknown;
  try {
    parsed = typeof rawCart === "string" ? JSON.parse(rawCart) : rawCart;
  } catch {
    return { ok: false, error: "Your cart could not be read. Please try again." };
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return { ok: false, error: "Add at least one item to your order." };
  }

  const wanted = new Map<string, number>();
  for (const entry of parsed.slice(0, 30)) {
    if (!entry || typeof entry !== "object") continue;
    const itemId = cleanText((entry as { itemId?: unknown }).itemId, 40);
    const qty = Math.floor(Number((entry as { qty?: unknown }).qty));
    if (!itemId || !Number.isFinite(qty) || qty < 1) continue;
    wanted.set(itemId, Math.min(10, (wanted.get(itemId) ?? 0) + qty));
  }
  if (wanted.size === 0) return { ok: false, error: "Add at least one item to your order." };

  const lines: CanteenOrderLine[] = [];
  let total = 0;
  for (const [itemId, qty] of wanted) {
    const item = menu.find((i) => i.id === itemId);
    if (!item || !item.available) {
      return { ok: false, error: "One of those items is no longer available. Refresh the menu." };
    }
    if (!Number.isFinite(item.price) || item.price < 0) {
      return { ok: false, error: "That item has an invalid price." };
    }
    lines.push({ itemId: item.id, name: item.name, qty, price: item.price });
    total += item.price * qty;
  }
  if (total <= 0 || total > 20_000) {
    return { ok: false, error: "That order total looks wrong. Please refresh and try again." };
  }
  return { ok: true, lines, total };
}
