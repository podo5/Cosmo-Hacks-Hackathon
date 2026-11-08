import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  Megaphone,
  QrCode,
  Users,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getEvent, getOrg, getUser, isLeaderOf, myRegistration, eventWaitlist } from "@/lib/db";
import { isEventFull, seatsTaken } from "@/lib/policy";
import { fmtDateFull, fmtDateLine, fmtTime, colorFor, initials, timeAgo } from "@/lib/format";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  btnDanger,
  btnOutline,
  btnPrimary,
  cn,
  inputCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { CheckInPanel } from "@/components/check-in-panel";
import {
  addEventToCalendar,
  checkInAttendee,
  decideRegistration,
  postEventUpdate,
  registerEvent,
} from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkin?: string }>;
};

export default async function EventPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { checkin } = await searchParams;
  const db = getDb();
  const me = await requireMe(db);
  const event = getEvent(db, id);
  if (!event) notFound();

  const org = getOrg(db, event.orgId);
  const organiser = getUser(db, event.createdBy);
  const areOrganiser = event.createdBy === me.user.id || isLeaderOf(db, me.user.id, event.orgId);
  const mine = myRegistration(db, event.id, me.user.id);
  const regs = db.registrations.filter((r) => r.eventId === event.id);
  const approved = regs.filter((r) => r.status === "approved");
  const pending = regs.filter((r) => r.status === "pending");
  // Pending requests also hold a place, matching the server-side capacity check.
  const taken = seatsTaken(regs);
  const full = isEventFull(event, regs);
  const checkinTokenValid = Boolean(checkin && event.checkInToken && checkin === event.checkInToken);
  const waitlist = eventWaitlist(db, event.id);
  const myWaitlistPosition =
    mine?.status === "waitlisted" ? waitlist.findIndex((w) => w.userId === me.user.id) + 1 : 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link
        href="/events"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> EventHub
      </Link>

      <Card className="overflow-hidden">
        {event.cover.startsWith("http") ? (
          <div className="relative h-40 lg:h-56">
            <Image
              src={event.cover}
              alt={`${event.title} cover`}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 768px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className={cn("h-40 lg:h-56", event.cover)} />
        )}
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="navy">{event.category}</Badge>
            <Badge tone={event.status === "open" ? "green" : "slate"}>{event.status}</Badge>
            {event.approvalRequired && <Badge tone="amber">Approval required</Badge>}
            {full && (
              <Badge tone={waitlist.length > 0 ? "amber" : "red"}>
                Full{waitlist.length > 0 ? ` · ${waitlist.length} waiting` : ""}
              </Badge>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-navy">{event.title}</h1>

          {org && (
            <Link
              href={`/communities/${org.slug}`}
              className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
            >
              <span>{org.emoji}</span> Organised by {org.name}
            </Link>
          )}

          <div className="mt-4 grid gap-2.5 text-sm text-slate-700 sm:grid-cols-2">
            <p className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-brand" /> {fmtDateFull(event.startsAt)}
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand" /> {fmtTime(event.startsAt)} – {fmtTime(event.endsAt)}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand" /> {event.venue}
            </p>
            <p className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand" /> {taken}/{event.capacity} seats taken
              {waitlist.length > 0 && (
                <span className="font-semibold text-slate-500">· {waitlist.length} waiting</span>
              )}
            </p>
          </div>

          <p className="mt-4 leading-relaxed text-slate-700">{event.description}</p>

          <div className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
            <p>
              <b>Eligibility:</b> {event.eligibility}
            </p>
            <p>
              <b>Registration deadline:</b> {fmtDateLine(event.regDeadline)}
            </p>
            <p className="hidden sm:block">
              <b>Organiser:</b>{" "}
              {organiser && (
                <Link href={`/profile/${organiser.id}`} className="font-bold text-navy hover:underline">
                  {organiser.name}
                </Link>
              )}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {mine ? (
              <>
                <Badge
                  tone={
                    mine.status === "approved"
                      ? "green"
                      : mine.status === "cancelled"
                        ? "slate"
                        : mine.status === "waitlisted"
                          ? "amber"
                          : "blue"
                  }
                >
                  {mine.status === "approved" && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {mine.status === "waitlisted" && myWaitlistPosition > 0
                    ? `Waitlisted · #${myWaitlistPosition} in line`
                    : mine.status === "waitlisted"
                      ? "Waitlisted"
                      : `Your registration: ${mine.status}`}
                </Badge>
                {mine.status === "approved" && mine.checkedInAt && (
                  <Badge tone="green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Checked in at {fmtTime(mine.checkedInAt)}
                  </Badge>
                )}
                {mine.status !== "cancelled" && event.status === "open" && (
                  <ActionForm action={registerEvent}>
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="action" value="cancel" />
                    <button className={btnDanger}>
                      {mine.status === "waitlisted" ? "Leave waitlist" : "Cancel registration"}
                    </button>
                  </ActionForm>
                )}
              </>
            ) : event.status === "open" && !full ? (
              <ActionForm action={registerEvent}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="action" value="register" />
                <button className={btnPrimary}>
                  {event.approvalRequired ? "Apply for registration" : "I'm attending"}
                </button>
              </ActionForm>
            ) : event.status === "open" && full ? (
              <>
                <ActionForm action={registerEvent}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="action" value="register" />
                  <button className={btnPrimary}>Join waitlist</button>
                </ActionForm>
                <p className="text-xs text-slate-500">
                  Full event — you&apos;ll be confirmed automatically when a seat frees up.
                </p>
              </>
            ) : (
              <Badge tone="slate">Registration closed</Badge>
            )}

            <ActionForm action={addEventToCalendar}>
              <input type="hidden" name="eventId" value={event.id} />
              <button className={btnOutline}>
                <CalendarPlus className="h-4 w-4" /> Add to my calendar
              </button>
            </ActionForm>

            <a href={`/api/ics/${event.id}`} className={btnOutline} download>
              <Download className="h-4 w-4" /> Download .ics
            </a>
          </div>
        </div>
      </Card>

      {checkin ? (
        <Card className="mt-5 border-blue-200 p-5">
          <SectionTitle>Event check-in</SectionTitle>
          {!checkinTokenValid ? (
            <p className="text-sm font-medium text-rose-600">
              This check-in link is invalid or has expired. Scan the QR code at the venue again.
            </p>
          ) : mine?.checkedInAt ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
              You&apos;re checked in for this event (at {fmtTime(mine.checkedInAt)}).
            </p>
          ) : mine?.status === "approved" ? (
            <>
              <p className="text-sm text-slate-600">
                Confirm you&apos;re here. Check-in opens 1 hour before the event and closes when it ends.
              </p>
              <CheckInPanel action={checkInAttendee} eventId={event.id} token={checkin!} />
            </>
          ) : mine?.status === "pending" ? (
            <p className="text-sm text-slate-600">
              Your registration is still waiting for organiser approval, so check-in isn&apos;t available yet.
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              You need an approved registration for this event to check in.
            </p>
          )}
        </Card>
      ) : null}

      <Card className="mt-5 p-5">
        <SectionTitle>Attending ({approved.length})</SectionTitle>
        {approved.length === 0 ? (
          <EmptyState icon={Users} title="No confirmed attendees yet" body="Be the first to register." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {approved.slice(0, 12).map((registration) => {
              const user = getUser(db, registration.userId);
              if (!user) return null;
              return (
                <Link
                  key={registration.id}
                  href={`/profile/${user.id}`}
                  className="flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-1 pr-3 hover:bg-slate-100"
                >
                  <Avatar
                    name={initials(user.name)}
                    src={user.avatar}
                    color={colorFor(user.name)}
                    size={26}
                  />
                  <span className="text-xs font-semibold text-slate-700">{user.name}</span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {areOrganiser && (
        <Card className="mt-5 border-blue-200 p-5">
          <SectionTitle
            right={
              <div className="flex items-center gap-2">
                <Badge tone="blue">Organiser tools</Badge>
                <Link href={`/events/${event.id}/checkin`} className={cn(btnOutline, "px-2.5 py-1 text-xs")}>
                  <QrCode className="h-3.5 w-3.5" /> Check-in
                </Link>
              </div>
            }
          >
            Manage event
          </SectionTitle>

          {waitlist.length > 0 && (
            <div className="mb-4">
              <p className="mb-1 text-sm font-bold text-navy">
                Waitlist ({waitlist.length}) — promoted automatically when a seat frees up
              </p>
              <div className="flex flex-col gap-2.5">
                {waitlist.map((registration, index) => {
                  const user = getUser(db, registration.userId);
                  if (!user) return null;
                  return (
                    <div
                      key={registration.id}
                      className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">
                        #{index + 1}
                      </span>
                      <Avatar
                        name={initials(user.name)}
                        src={user.avatar}
                        color={colorFor(user.name)}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-navy">{user.name}</p>
                        <p className="text-xs text-slate-500">
                          {user.grade} · joined {timeAgo(registration.createdAt)}
                        </p>
                      </div>
                      <ActionForm action={decideRegistration}>
                        <input type="hidden" name="regId" value={registration.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <button className={cn(btnPrimary, "px-3 py-1.5 text-xs")}>Promote</button>
                      </ActionForm>
                      <ActionForm action={decideRegistration}>
                        <input type="hidden" name="regId" value={registration.id} />
                        <input type="hidden" name="decision" value="reject" />
                        <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>Remove</button>
                      </ActionForm>
                    </div>
                  );
                })}
                {isEventFull(event, regs) && (
                  <p className="text-xs text-slate-500">
                    Manual promotion is blocked while the event is full — remove or reject an attendee first,
                    or wait for a cancellation.
                  </p>
                )}
              </div>
            </div>
          )}

          {event.approvalRequired && pending.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-sm font-bold text-navy">Registration requests ({pending.length})</p>
              <div className="flex flex-col gap-2.5">
                {pending.map((registration) => {
                  const user = getUser(db, registration.userId);
                  if (!user) return null;
                  return (
                    <div
                      key={registration.id}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                    >
                      <Avatar
                        name={initials(user.name)}
                        src={user.avatar}
                        color={colorFor(user.name)}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-navy">{user.name}</p>
                        <p className="text-xs text-slate-500">
                          {user.grade} · {timeAgo(registration.createdAt)}
                        </p>
                      </div>
                      <ActionForm action={decideRegistration}>
                        <input type="hidden" name="regId" value={registration.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <button className={cn(btnPrimary, "px-3 py-1.5 text-xs")}>Approve</button>
                      </ActionForm>
                      <ActionForm action={decideRegistration}>
                        <input type="hidden" name="regId" value={registration.id} />
                        <input type="hidden" name="decision" value="reject" />
                        <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>Reject</button>
                      </ActionForm>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <details>
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-brand">
              <Megaphone className="h-4 w-4" /> Post an event update (notifies all attendees)
            </summary>
            <ActionForm action={postEventUpdate} resetOnSuccess className="mt-3 flex flex-col gap-2">
              <input type="hidden" name="eventId" value={event.id} />
              <textarea
                name="content"
                rows={2}
                required
                maxLength={2000}
                placeholder="e.g. Bring your own laptop. Doors open 30 minutes early."
                className={cn(inputCls, "resize-none")}
              />
              <div className="flex justify-end">
                <button className={btnPrimary}>Publish update</button>
              </div>
            </ActionForm>
          </details>
        </Card>
      )}
    </div>
  );
}
