import Link from "next/link";
import { CalendarDays, Clock, HeartHandshake, MapPin, Users } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getOrg, getUser, leaderOrgIds } from "@/lib/db";
import { fmtDate, timeAgo } from "@/lib/format";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  btnOutline,
  btnPrimary,
  cn,
  inputCls,
  selectCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import {
  createVolunteerOpportunity,
  deleteVolunteerOpportunity,
  joinVolunteer,
  withdrawVolunteer,
} from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function VolunteerPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { tab = "upcoming" } = await searchParams;
  const now = Date.now();

  const opportunities = [...(db.volunteerOpportunities || [])].sort((a, b) => a.date - b.date);
  const shown =
    tab === "past"
      ? opportunities.filter((o) => o.date < now).reverse()
      : tab === "all"
        ? opportunities
        : opportunities.filter((o) => o.date >= now);

  const mySignups = (db.volunteerSignups || []).filter(
    (s) => s.userId === me.user.id && s.status === "confirmed",
  );
  const myHours = mySignups.reduce((sum, s) => {
    const opp = opportunities.find((o) => o.id === s.opportunityId);
    return opp && opp.date < now ? sum + opp.hours : sum;
  }, 0);
  const upcomingHours = mySignups.reduce((sum, s) => {
    const opp = opportunities.find((o) => o.id === s.opportunityId);
    return opp && opp.date >= now ? sum + opp.hours : sum;
  }, 0);
  const myOrgIds = leaderOrgIds(db, me.user.id);
  const dateInput = new Date(now + 7 * 86_400_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <HeartHandshake className="h-6 w-6 text-brand" /> VolunteerHub
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Give a few hours, earn verified service hours and support campus events.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="green">{myHours}h completed</Badge>
          <Badge tone="blue">{upcomingHours}h upcoming</Badge>
          <Badge tone="slate">{opportunities.filter((o) => o.date >= now).length} open roles</Badge>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 space-y-3 lg:order-1">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "upcoming", label: "Upcoming" },
              { key: "past", label: "Past" },
              { key: "all", label: "All" },
            ].map((t) => (
              <Link
                key={t.key}
                href={`/volunteer?tab=${t.key}`}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  tab === t.key
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {t.label}
              </Link>
            ))}
          </div>

          {shown.length === 0 ? (
            <EmptyState
              icon={HeartHandshake}
              title="No opportunities here"
              body="Check the upcoming tab, or post a role for your club using the form."
            />
          ) : (
            shown.map((o) => {
              const org = getOrg(db, o.orgId);
              const creator = getUser(db, o.createdBy);
              const allSignups = (db.volunteerSignups || []).filter((s) => s.opportunityId === o.id);
              // Confirmed signups occupy slots; waitlisted ones are the FIFO queue.
              const signups = allSignups.filter((s) => s.status === "confirmed");
              const waitlist = allSignups
                .filter((s) => s.status === "waitlisted")
                .sort((a, b) => a.createdAt - b.createdAt);
              const mineSignup = allSignups.find((s) => s.userId === me.user.id);
              const mine = mineSignup?.status === "confirmed";
              const mineWaitlisted = mineSignup?.status === "waitlisted";
              const mineWaitlistPosition = mineWaitlisted
                ? waitlist.findIndex((s) => s.userId === me.user.id) + 1
                : 0;
              const full = o.slots > 0 && signups.length >= o.slots;
              const past = o.date < now;
              const canDelete = o.createdBy === me.user.id || me.council;
              return (
                <Card key={o.id} className="p-4">
                  <div className="flex flex-wrap items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {org ? (
                          <Link
                            href={`/communities/${org.slug}`}
                            className="text-[11px] font-bold uppercase tracking-wide text-brand hover:underline"
                          >
                            {org.name}
                          </Link>
                        ) : (
                          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                            Campus
                          </span>
                        )}
                        <Badge tone={past ? "slate" : full ? "amber" : "green"}>
                          {past
                            ? "Completed"
                            : full
                              ? waitlist.length > 0
                                ? `Full · ${waitlist.length} waiting`
                                : "Full"
                              : "Open"}
                        </Badge>
                      </div>
                      <h2 className="mt-1 font-bold text-navy">{o.title}</h2>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">{o.description}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" /> {fmtDate(o.date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> {o.location}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" /> {o.hours} hours
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" /> {signups.length}/{o.slots} filled
                      {waitlist.length > 0 && <span>· {waitlist.length} waiting</span>}
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn("h-full rounded-full", full ? "bg-amber-500" : "bg-brand")}
                      style={{ width: `${Math.min(100, (signups.length / o.slots) * 100)}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {!past &&
                      (mine ? (
                        <>
                          <Badge tone="green">You&apos;re volunteering</Badge>
                          <ActionForm action={withdrawVolunteer}>
                            <input type="hidden" name="id" value={o.id} />
                            <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>
                              Withdraw sign-up
                            </button>
                          </ActionForm>
                        </>
                      ) : mineWaitlisted ? (
                        <>
                          <Badge tone="amber">
                            {mineWaitlistPosition > 0
                              ? `Waitlisted · #${mineWaitlistPosition} in line`
                              : "Waitlisted"}
                          </Badge>
                          <ActionForm action={withdrawVolunteer}>
                            <input type="hidden" name="id" value={o.id} />
                            <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>Leave waitlist</button>
                          </ActionForm>
                        </>
                      ) : (
                        <ActionForm action={joinVolunteer}>
                          <input type="hidden" name="id" value={o.id} />
                          <button className={cn(full ? btnOutline : btnPrimary, "px-3 py-1.5 text-xs")}>
                            {full ? "Join waitlist" : "Sign up"}
                          </button>
                        </ActionForm>
                      ))}
                    {canDelete && (
                      <ActionForm action={deleteVolunteerOpportunity} className="ml-auto" hideError>
                        <input type="hidden" name="id" value={o.id} />
                        <button className="text-[11px] font-semibold text-slate-400 hover:text-rose-600">
                          Remove
                        </button>
                      </ActionForm>
                    )}
                  </div>

                  {signups.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                      <span className="text-[11px] font-semibold text-slate-400">Volunteers:</span>
                      {signups.slice(0, 8).map((s) => {
                        const u = getUser(db, s.userId);
                        if (!u) return null;
                        return (
                          <Link
                            key={s.id}
                            href={`/profile/${u.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            <Avatar name={u.name} src={u.avatar} color="bg-slate-400" size={16} />{" "}
                            {u.name.split(" ")[0]}
                          </Link>
                        );
                      })}
                      {signups.length > 8 && (
                        <span className="text-[11px] text-slate-400">+{signups.length - 8} more</span>
                      )}
                    </div>
                  )}

                  {creator && (
                    <p className="mt-2 text-[10px] text-slate-400">
                      Posted by{" "}
                      <Link href={`/profile/${creator.id}`} className="font-semibold hover:underline">
                        {creator.name}
                      </Link>{" "}
                      · {timeAgo(o.createdAt)}
                    </p>
                  )}
                </Card>
              );
            })
          )}
        </div>

        <aside className="order-1 space-y-3 lg:order-2">
          <Card className="p-4 lg:sticky lg:top-20">
            <SectionTitle>Post an opportunity</SectionTitle>
            <ActionForm action={createVolunteerOpportunity} resetOnSuccess className="flex flex-col gap-2.5">
              <input
                name="title"
                maxLength={120}
                placeholder="Role title (e.g. Event marshals)"
                className={cn(inputCls, "text-sm")}
                required
              />
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                placeholder="What will volunteers do?"
                className={cn(inputCls, "resize-none text-sm")}
                required
              />
              <input
                name="location"
                maxLength={120}
                placeholder="Meeting point"
                className={cn(inputCls, "text-sm")}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  name="date"
                  type="date"
                  defaultValue={dateInput}
                  className={cn(inputCls, "text-xs")}
                  required
                />
                <input
                  name="hours"
                  type="number"
                  min={1}
                  max={12}
                  defaultValue={3}
                  className={cn(inputCls, "text-xs")}
                  aria-label="Hours"
                  required
                />
              </div>
              <input
                name="slots"
                type="number"
                min={1}
                max={200}
                defaultValue={10}
                className={cn(inputCls, "text-sm")}
                aria-label="Volunteer slots"
                required
              />
              {myOrgIds.length > 0 && (
                <select name="orgId" defaultValue="" className={cn(selectCls, "text-xs")}>
                  <option value="">Independent / campus-wide</option>
                  {myOrgIds.map((id) => {
                    const org = getOrg(db, id);
                    return org ? (
                      <option key={id} value={id}>
                        {org.name}
                      </option>
                    ) : null;
                  })}
                </select>
              )}
              <button className={cn(btnPrimary, "w-full")}>Publish opportunity</button>
            </ActionForm>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-bold text-navy">Your service record</p>
            <p className="mt-1 text-2xl font-extrabold text-brand">{myHours}h</p>
            <p className="text-[11px] text-slate-500">verified hours from completed shifts</p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Hours are counted automatically once the shift date passes. They appear on your profile
              alongside achievements.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
