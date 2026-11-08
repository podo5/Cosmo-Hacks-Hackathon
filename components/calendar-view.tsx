"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { CALENDAR_COLORS, eventColor, colorName } from "@/lib/calendar-colors";
import type { ActionResult } from "@/lib/types";
import { ActionForm } from "./action-form";

export type CalendarViewEvent = {
  id: string;
  title: string;
  description?: string;
  date: number;
  type: "private" | "public";
  color: string;
  ownerName?: string;
  isMine: boolean;
};

type Props = {
  events: CalendarViewEvent[];
  initialYear: number;
  initialMonth: number; // 0-11
  todayKey: string; // YYYY-MM-DD
  onDelete: (fd: FormData) => Promise<ActionResult>;
  onRecolor: (fd: FormData) => Promise<ActionResult>;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyFor = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function CalendarView({ events, initialYear, initialMonth, todayKey, onDelete, onRecolor }: Props) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [selected, setSelected] = useState<string | null>(todayKey);

  const byDay = useMemo(() => {
    const map: Record<string, CalendarViewEvent[]> = {};
    events.forEach((ev) => {
      const d = new Date(ev.date);
      const k = keyFor(d);
      (map[k] ||= []).push(ev);
    });
    Object.values(map).forEach((list) => list.sort((a, b) => a.date - b.date));
    return map;
  }, [events]);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthLabel = new Date(year, month, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const monthEventCount = Object.entries(byDay).reduce(
    (acc, [k, list]) => (k.startsWith(`${year}-${pad(month + 1)}`) ? acc + list.length : acc),
    0,
  );

  const selectedDate = selected ? new Date(`${selected}T12:00:00`) : null;
  const selectedEvents = selected ? (byDay[selected] ?? []) : [];

  function go(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelected(null);
  }

  function goToday() {
    const d = new Date();
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelected(todayKey);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Month header */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <div className="text-lg font-extrabold text-navy">{monthLabel}</div>
            <div className="text-xs text-slate-400">
              {monthEventCount} {monthEventCount === 1 ? "date" : "dates"} marked
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous month"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next month"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday labels */}
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="py-2 text-center text-[11px] font-bold uppercase tracking-wide text-slate-400"
            >
              {d.slice(0, 3)}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            if (day === null)
              return (
                <div
                  key={`blank-${idx}`}
                  className="min-h-16 border-b border-r border-slate-100 bg-slate-50/40 sm:min-h-24"
                />
              );
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const list = byDay[key] ?? [];
            const isToday = key === todayKey;
            const isSelected = key === selected;
            const uniqueColors = Array.from(new Set(list.map((e) => eventColor(e.color, e.type)))).slice(
              0,
              3,
            );
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                aria-label={`${monthLabel} ${day}${list.length ? `, ${list.length} events` : ", no events"}`}
                className={`min-h-16 border-b border-r border-slate-100 p-1.5 text-left align-top transition sm:min-h-24 sm:p-2 ${
                  isSelected ? "bg-blue-50/70 ring-2 ring-inset ring-blue-500/40" : "hover:bg-slate-50"
                }`}
              >
                <span
                  className={`inline-grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                    isToday ? "bg-blue-600 text-white" : "text-slate-600"
                  }`}
                >
                  {day}
                </span>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {uniqueColors.map((c) => (
                    <span
                      key={c}
                      className="h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
                      style={{ background: c }}
                    />
                  ))}
                  {list.length > 3 && (
                    <span className="text-[9px] font-bold text-slate-400">+{list.length - 3}</span>
                  )}
                </div>
                <div className="mt-1 hidden space-y-0.5 sm:block">
                  {list.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className="truncate rounded px-1 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: `${eventColor(ev.color, ev.type)}1a`,
                        color: eventColor(ev.color, ev.type),
                      }}
                    >
                      {ev.title}
                    </div>
                  ))}
                  {list.length > 2 && (
                    <div className="px-1 text-[9px] font-semibold text-slate-400">
                      +{list.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          {CALENDAR_COLORS.map((c) => (
            <span key={c.value} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.value }} />
              {c.name}
            </span>
          ))}
          <span className="ml-auto flex items-center gap-3 text-[11px] font-medium text-slate-400">
            <span>🔒 Private (only you)</span>
            <span>🌐 Public (everyone)</span>
          </span>
        </div>
      </div>

      {/* Selected day */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-bold text-navy">
            {selectedDate
              ? selectedDate.toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
              : "Pick a day"}
          </h2>
          {selectedDate && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
              {selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}
            </span>
          )}
        </div>

        {!selected && (
          <p className="py-4 text-center text-sm text-slate-400">
            Tap any day on the calendar to see what&apos;s happening.
          </p>
        )}
        {selected && selectedEvents.length === 0 && (
          <p className="py-4 text-center text-sm text-slate-400">
            Nothing scheduled on this day. Add one with the form above.
          </p>
        )}

        <div className="space-y-2">
          {selectedEvents.map((ev) => {
            const color = eventColor(ev.color, ev.type);
            return (
              <div
                key={ev.id}
                className="rounded-xl border border-slate-200 bg-white p-3"
                style={{ borderLeft: `4px solid ${color}` }}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-navy">{ev.title}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{ background: `${color}1f`, color }}
                      >
                        {ev.type === "private" ? "🔒 Private" : "🌐 Public"}
                      </span>
                    </div>
                    {ev.description && <p className="mt-0.5 text-sm text-slate-600">{ev.description}</p>}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {colorName(color)} ·{" "}
                      {ev.isMine ? "Added by you" : `Added by ${ev.ownerName ?? "a student"}`}
                    </p>
                  </div>
                  {ev.isMine && (
                    <ActionForm action={onDelete} hideError>
                      <input type="hidden" name="id" value={ev.id} />
                      <button
                        type="submit"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                        title="Delete event"
                        aria-label={`Delete ${ev.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </ActionForm>
                  )}
                </div>

                {ev.isMine && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
                    <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Color
                    </span>
                    {CALENDAR_COLORS.map((c) => (
                      <ActionForm key={c.value} action={onRecolor} hideError>
                        <input type="hidden" name="id" value={ev.id} />
                        <input type="hidden" name="color" value={c.value} />
                        <button
                          type="submit"
                          title={`Color this event ${c.name}`}
                          aria-label={`Color this event ${c.name}`}
                          className={`h-5 w-5 rounded-full transition hover:scale-110 ${color.toLowerCase() === c.value.toLowerCase() ? "ring-2 ring-slate-900 ring-offset-1" : "ring-1 ring-slate-200"}`}
                          style={{ background: c.value }}
                        />
                      </ActionForm>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
