import Link from "next/link";
import { CalendarClock, ReceiptText, RotateCcw, UtensilsCrossed } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CANTEEN_PICKUP_SLOTS } from "@/lib/canteen";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, SectionTitle, btnOutline, cn } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { CanteenOrderForm } from "@/components/canteen-order";
import { advanceCanteenOrder, cancelCanteenOrder, placeCanteenOrder } from "@/lib/actions";
import type { CanteenOrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<CanteenOrderStatus, "slate" | "amber" | "blue" | "green" | "red"> = {
  placed: "amber",
  preparing: "blue",
  ready: "green",
  collected: "slate",
  cancelled: "red",
};

const STATUS_LABEL: Record<CanteenOrderStatus, string> = {
  placed: "Order placed",
  preparing: "Being prepared",
  ready: "Ready for pickup",
  collected: "Collected",
  cancelled: "Cancelled",
};

export default async function CanteenPage({ searchParams }: { searchParams: Promise<{ reorder?: string }> }) {
  const db = getDb();
  const me = await requireMe(db);
  const { reorder } = await searchParams;

  const items = (db.canteenItems || []).filter((i) => i.available);
  const orders = (db.canteenOrders || [])
    .filter((o) => o.userId === me.user.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const active = orders.filter((o) => o.status !== "collected" && o.status !== "cancelled");
  const spent = orders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.total, 0);
  const canManage = me.council;

  // Re-ordering is limited to this student's own orders, and unavailable dishes
  // are quietly skipped so the cart never contains something the kitchen cannot
  // make today.
  const reorderOrder = reorder ? orders.find((o) => o.id === reorder) : undefined;
  const initialQty = reorderOrder
    ? Object.fromEntries(
        reorderOrder.items
          .filter((line) => items.some((item) => item.id === line.itemId))
          .map((line) => [line.itemId, Math.max(1, Math.min(10, line.qty))]),
      )
    : undefined;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <UtensilsCrossed className="h-6 w-6 text-brand" /> SmartCanteen
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pre-order from today&apos;s menu, pick a slot and skip the queue.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone="blue">{items.length} items today</Badge>
          <Badge tone={active.length ? "green" : "slate"}>{active.length} active orders</Badge>
          <Badge tone="slate">₹{spent} spent</Badge>
        </div>
      </header>

      <div id="order" className="scroll-mt-20">
        <CanteenOrderForm
          key={reorderOrder?.id ?? "menu"}
          items={items}
          slots={CANTEEN_PICKUP_SLOTS}
          action={placeCanteenOrder}
          initialQty={initialQty}
          reorder={Boolean(reorderOrder)}
        />
      </div>

      <Card className="p-5">
        <SectionTitle right={<Badge tone="slate">{orders.length} total</Badge>}>
          Your previous orders
        </SectionTitle>
        {orders.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No orders yet"
            body="Your SmartCanteen receipts and QR pickup tickets will appear here."
          />
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div key={order.id} className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-navy">
                      {order.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" /> {order.pickupSlot}
                      </span>
                      <span>·</span>
                      <span>{timeAgo(order.createdAt)}</span>
                      <span>·</span>
                      <span>Order #{order.id.slice(-6).toUpperCase()}</span>
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[order.status]}>{STATUS_LABEL[order.status]}</Badge>
                  <span className="text-sm font-extrabold text-navy">₹{order.total}</span>
                </div>

                {order.note && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                    Note: {order.note}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {order.status !== "cancelled" && (
                    <Link
                      href={`/canteen?reorder=${order.id}#order`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-brand transition hover:bg-blue-50"
                    >
                      <RotateCcw className="mt-0.5 h-3 w-3 shrink-0" /> Reorder these items
                    </Link>
                  )}
                  {["placed", "preparing", "ready"].includes(order.status) && (
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
                        `Sorum:CANTEEN:${order.id}`,
                      )}`}
                      alt={`Pickup QR code for order ${order.id}`}
                      width={110}
                      height={110}
                      className="rounded-lg border border-slate-200 bg-white p-1"
                    />
                  )}
                  {order.status === "placed" || order.status === "preparing" ? (
                    <ActionForm action={cancelCanteenOrder}>
                      <input type="hidden" name="id" value={order.id} />
                      <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>Cancel order</button>
                    </ActionForm>
                  ) : null}
                  {canManage && ["placed", "preparing", "ready"].includes(order.status) ? (
                    <ActionForm action={advanceCanteenOrder}>
                      <input type="hidden" name="id" value={order.id} />
                      <button className="rounded-lg bg-navy px-2.5 py-1 text-xs font-semibold text-white">
                        Advance status
                      </button>
                    </ActionForm>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
