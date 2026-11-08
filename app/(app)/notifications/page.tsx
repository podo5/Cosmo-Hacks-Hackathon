import Link from "next/link";
import { Bell, CheckCheck, Vote } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Card, EmptyState, btnOutline, cn } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { NotificationPrefs } from "@/components/notification-prefs";
import { markAllRead, markRead } from "@/lib/actions";

export const dynamic = "force-dynamic";

const TYPE_EMOJI: Record<string, string> = {
  membership: "🤝",
  membership_request: "📥",
  registration: "🎟️",
  event_update: "📣",
  event: "📅",
  post: "📝",
  comment: "💬",
  team: "🧩",
  suggestion: "💡",
  report: "🚩",
  welcome: "👋",
};

const FILTERS: { key: string; label: string; types?: string[] }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "membership", label: "Membership", types: ["membership", "membership_request"] },
  { key: "events", label: "Events", types: ["registration", "event_update", "event"] },
  { key: "teams", label: "Teams", types: ["team"] },
  { key: "council", label: "Council", types: ["suggestion", "report"] },
];

type Props = { searchParams: Promise<{ filter?: string }> };

export default async function NotificationsPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { filter = "all" } = await searchParams;

  const mine = db.notifications
    .filter((n) => n.userId === me.user.id)
    .sort((a, b) => Number(a.read) - Number(b.read) || b.createdAt - a.createdAt);
  const unread = mine.filter((n) => !n.read).length;

  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const visible = mine.filter((notification) => {
    if (active.key === "all") return true;
    if (active.key === "unread") return !notification.read;
    return active.types?.includes(notification.type) ?? true;
  });

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Notifications</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {unread > 0
              ? `You have ${unread} unread notification${unread > 1 ? "s" : ""}.`
              : "You're all caught up."}
          </p>
        </div>
        {unread > 0 && (
          <ActionForm action={markAllRead}>
            <button className={cn(btnOutline, "text-xs")}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </ActionForm>
        )}
      </div>

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <Link
            key={item.key}
            href={item.key === "all" ? "/notifications" : `/notifications?filter=${item.key}`}
            scroll={false}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
              active.key === item.key
                ? "border-brand bg-brand text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            )}
          >
            {item.label}
            {item.key === "unread" && unread > 0 ? ` (${unread})` : ""}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {visible.length === 0 && (
          <EmptyState
            icon={Bell}
            title={filter === "unread" ? "No unread notifications" : "No notifications here yet"}
            body="Actions like approvals and registrations will show up here."
            action={
              <Link href="/home" className="text-sm font-semibold text-brand hover:underline">
                Back to the feed
              </Link>
            }
          />
        )}
        {visible.map((notification) => (
          <Card
            key={notification.id}
            className={cn(
              "flex items-start gap-3 p-4",
              !notification.read && "border-blue-200 bg-blue-50/50",
            )}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-lg">
              {TYPE_EMOJI[notification.type] ?? "🔔"}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-bold", notification.read ? "text-slate-700" : "text-navy")}>
                {notification.title}
              </p>
              <p className="mt-0.5 text-sm text-slate-600">{notification.body}</p>
              <div className="mt-1.5 flex items-center gap-3">
                <Link href={notification.link} className="text-xs font-bold text-brand hover:underline">
                  Open →
                </Link>
                <span className="text-[11px] text-slate-400">{timeAgo(notification.createdAt)}</span>
                {!notification.read && (
                  <ActionForm action={markRead}>
                    <input type="hidden" name="id" value={notification.id} />
                    <button className="text-xs text-slate-400 hover:text-slate-700">Mark read</button>
                  </ActionForm>
                )}
              </div>
            </div>
            {!notification.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />}
          </Card>
        ))}
      </div>

      <NotificationPrefs />

      <Card className="mt-4 p-4 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Vote className="h-4 w-4 text-teal-500" />
          <span>
            Notifications with links take you straight to the item that changed — requests, events, teams and
            suggestions.
          </span>
        </div>
      </Card>
    </div>
  );
}
