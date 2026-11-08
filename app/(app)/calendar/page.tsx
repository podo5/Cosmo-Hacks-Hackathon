import { getDb } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { Card, EmptyState, btnPrimary, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { addCalendarEvent, deleteCalendarEvent, setCalendarEventColor } from "@/lib/actions";
import { CALENDAR_COLORS, eventColor } from "@/lib/calendar-colors";
import { CalendarView, type CalendarViewEvent } from "@/components/calendar-view";
import { CalendarDays } from "lucide-react";

export const dynamic = "force-dynamic";

const pad = (n: number) => String(n).padStart(2, "0");

export default async function CalendarPage() {
  const db = getDb();
  const me = await requireMe(db);

  const visible = (db.calendarEvents || []).filter((e) => e.userId === me.user.id || e.type === "public");

  const events: CalendarViewEvent[] = visible
    .map((e) => {
      const color = eventColor(e.color, e.type);
      return {
        id: e.id,
        title: e.title,
        description: e.description,
        date: e.date,
        type: e.type,
        color,
        ownerName: db.users.find((u) => u.id === e.userId)?.name,
        isMine: e.userId === me.user.id,
      };
    })
    .sort((a, b) => a.date - b.date);

  const now = new Date();
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const nowTs = now.getTime();
  const upcoming = events.filter((e) => e.date >= nowTs).slice(0, 6);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-1">
        <svg className="h-6 w-6 text-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <h1 className="text-2xl font-extrabold text-navy">My Calendar</h1>
      </div>
      <p className="mb-6 text-sm text-slate-500">
        Public dates from the whole school plus your own private notes — only you can see the private ones.
      </p>

      <Card className="mb-6 p-5">
        <h2 className="font-bold text-navy mb-3 flex items-center gap-2">
          <span className="grid h-5 w-5 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
            +
          </span>
          Add a Date
        </h2>
        <ActionForm action={addCalendarEvent} resetOnSuccess className="grid gap-3 md:grid-cols-3">
          <input name="title" placeholder="Event title" className={`${inputCls} md:col-span-2`} required />
          <input name="date" type="date" defaultValue={todayKey} className={inputCls} required />
          <input
            name="description"
            placeholder="Description (optional)"
            className={`${inputCls} md:col-span-2`}
          />
          <select name="type" className={inputCls} defaultValue="private">
            <option value="private">🔒 Private (only me)</option>
            <option value="public">🌐 Public (everyone)</option>
          </select>
          <div className="flex items-center gap-2 md:col-span-2">
            <span className="text-xs font-semibold text-slate-500">Color</span>
            <div className="flex items-center gap-2">
              {CALENDAR_COLORS.map((c, i) => (
                <label key={c.value} className="cursor-pointer" title={c.name}>
                  <input
                    type="radio"
                    name="color"
                    value={c.value}
                    defaultChecked={i === 0}
                    className="peer sr-only"
                  />
                  <span
                    className="block h-6 w-6 rounded-full ring-2 ring-transparent transition peer-checked:ring-slate-900 peer-checked:ring-offset-2"
                    style={{ background: c.value }}
                  />
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className={btnPrimary}>
            Add Event
          </button>
        </ActionForm>
        <p className="mt-2 text-[11px] text-slate-400">
          Tip: pick a color for each date so exams, practices and club meetings are easy to tell apart. You
          can recolor a date later by tapping it on the calendar.
        </p>
      </Card>

      <CalendarView
        events={events}
        initialYear={now.getFullYear()}
        initialMonth={now.getMonth()}
        todayKey={todayKey}
        onDelete={deleteCalendarEvent}
        onRecolor={setCalendarEventColor}
      />

      <Card className="mt-6">
        <h2 className="font-bold text-navy mb-3">Coming Up Next</h2>
        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming dates yet"
            body="Add exams, practices or club meetings with the form above so they show up here."
          />
        ) : (
          <div className="space-y-2">
            {upcoming.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
                style={{ borderLeft: `4px solid ${ev.color}` }}
              >
                <div
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white"
                  style={{ background: ev.color }}
                >
                  <span className="text-sm font-extrabold leading-none">{new Date(ev.date).getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-bold text-navy">{ev.title}</span>
                    <span
                      className="text-[10px] font-bold uppercase tracking-wide"
                      style={{ color: ev.color }}
                    >
                      {ev.isMine ? (ev.type === "private" ? "Private" : "Public") : "Public"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {new Date(ev.date).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                    {!ev.isMine && ev.ownerName ? ` · by ${ev.ownerName}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
