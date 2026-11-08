import Image from "next/image";
import Link from "next/link";
import { CalendarDays, MapPin, Search, Users } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, eventWaitlist, myRegistration, upcomingEvents } from "@/lib/db";
import { isEventFull, seatsTaken } from "@/lib/policy";
import { CAT_LABEL } from "@/lib/view";
import { fmtDateLine } from "@/lib/format";
import { Badge, Card, EmptyState, cn, inputCls } from "@/components/ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; cat?: string }> };

export default async function EventsPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { q = "", cat = "all" } = await searchParams;

  const query = q.toLowerCase();
  const cats = [...new Set(db.events.map((e) => e.category))];
  const events = db.events
    .filter((e) => (cat === "all" ? true : e.category === cat))
    .filter(
      (e) => !query || e.title.toLowerCase().includes(query) || e.description.toLowerCase().includes(query),
    )
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || a.startsAt - b.startsAt);

  const chipParams = (key: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (key !== "all") p.set("cat", key);
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">EventHub</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Discover everything happening on campus. {upcomingEvents(db).length} events open for registration.
        </p>
      </div>

      <form className="relative mt-5" action="/events" method="get">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search events…"
          className={cn(inputCls, "py-2.5 pl-10")}
        />
        {cat !== "all" && <input type="hidden" name="cat" value={cat} />}
      </form>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
        {["all", ...cats].map((c) => (
          <Link
            key={c}
            href={`/events${chipParams(c)}`}
            scroll={false}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
              cat === c
                ? "border-brand bg-brand text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            )}
          >
            {c === "all" ? "All categories" : c}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {events.length === 0 && (
          <div className="sm:col-span-2">
            <EmptyState
              icon={CalendarDays}
              title="No events match"
              body="Try another search term or category."
              action={
                <Link href="/events" className="text-sm font-semibold text-brand hover:underline">
                  Clear filters
                </Link>
              }
            />
          </div>
        )}
        {events.map((e) => {
          const org = db.orgs.find((o) => o.id === e.orgId);
          const eventRegs = db.registrations.filter((r) => r.eventId === e.id);
          const mine = myRegistration(db, e.id, me.user.id);
          // Approved + pending both occupy a seat, matching the server-side gate.
          const taken = seatsTaken(eventRegs);
          const full = isEventFull(e, eventRegs);
          const waiting = eventWaitlist(db, e.id).length;
          const mineLabel =
            mine?.status === "approved"
              ? "✓ Registered"
              : mine?.status === "waitlisted"
                ? "⏳ Waitlisted"
                : mine?.status === "pending"
                  ? "Pending"
                  : null;
          const mineTone =
            mine?.status === "approved" ? "green" : mine?.status === "waitlisted" ? "amber" : "blue";
          return (
            <Link key={e.id} href={`/events/${e.id}`}>
              <Card className="h-full overflow-hidden transition hover:border-blue-200 hover:shadow-md">
                {e.cover.startsWith("http") ? (
                  <div className="relative h-28">
                    <Image
                      src={e.cover}
                      alt={`${e.title} cover`}
                      fill
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-cover"
                    />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone="navy">{e.category}</Badge>
                      {mineLabel && <Badge tone={mineTone}>{mineLabel}</Badge>}
                    </div>
                  </div>
                ) : (
                  <div className={cn("h-28", e.cover, "relative")}>
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <Badge tone="navy">{e.category}</Badge>
                      {mineLabel && <Badge tone={mineTone}>{mineLabel}</Badge>}
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-1.5 p-4">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate font-bold text-navy">{e.title}</h3>
                  </div>
                  {org && (
                    <p className="text-xs font-semibold text-brand">
                      {org.emoji} {org.name}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarDays className="h-3.5 w-3.5" /> {fmtDateLine(e.startsAt)}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {e.venue}
                  </p>
                  <div className="mt-1 flex items-center justify-between">
                    <span
                      className={cn(
                        "flex items-center gap-1.5 text-xs font-semibold",
                        full ? "text-rose-500" : "text-emerald-600",
                      )}
                    >
                      <Users className="h-3.5 w-3.5" /> {taken}/{e.capacity}
                      {full && " · Full"}
                      {full && waiting > 0 && ` · ${waiting} waiting`}
                    </span>
                    {e.status !== "open" ? (
                      <Badge tone="slate">{e.status}</Badge>
                    ) : (
                      <span className="text-xs font-bold text-brand">View details →</span>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
