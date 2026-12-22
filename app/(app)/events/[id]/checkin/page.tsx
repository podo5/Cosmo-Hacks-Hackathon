import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft, User } from "lucide-react";
import { getDb, getEvent, getUser, isLeaderOf, ensureEventCheckInToken } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { fmtDateFull, fmtTime, colorFor } from "@/lib/format";
import { generateQR } from "@/lib/qr";
import { Avatar, Badge, btnOutline, btnPrimary, Card, EmptyState, SectionTitle } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { checkInAttendee } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function CheckInPage({ params }: Props) {
  const { id } = await params;
  const db = getDb();
  const me = await requireMe(db);
  const event = getEvent(db, id);
  if (!event) notFound();

  const allowed = event.createdBy === me.user.id || isLeaderOf(db, me.user.id, event.orgId);
  if (!allowed) {
    return (
      <div className="mx-auto w-full max-w-md">
        <EmptyState
          icon={User}
          title="Organisers only"
          body="Ask the event organiser to open the check-in QR code."
          action={
            <Link href={`/events/${event.id}`} className="text-sm font-semibold text-brand hover:underline">
              Back to the event
            </Link>
          }
        />
      </div>
    );
  }

  // Lazy-generate and persist the secret check-in token for older events.
  const token = ensureEventCheckInToken(event);

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? "http";
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ?? `${protocol}://${host}`;
  const checkInUrl = `${baseUrl}/events/${event.id}?checkin=${encodeURIComponent(token)}`;
  const qrSvg = await generateQR(checkInUrl);

  const registrations = db.registrations.filter((r) => r.eventId === event.id && r.status === "approved");
  const checkedIn = registrations.filter((r) => Boolean(r.checkedInAt)).length;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Link
        href={`/events/${event.id}`}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to event
      </Link>

      <Card className="p-6">
        <SectionTitle
          right={
            <Badge tone="green">
              {checkedIn} / {registrations.length} checked in
            </Badge>
          }
        >
          Check-in desk
        </SectionTitle>
        <h1 className="text-xl font-extrabold text-navy">{event.title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {fmtDateFull(event.startsAt)} · {fmtTime(event.startsAt)} · {event.venue}
        </p>

        <div
          className="mx-auto mt-6 w-fit rounded-2xl border border-slate-200 bg-white p-4"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
        />

        <p className="mt-4 text-xs text-slate-400">
          Attendees scan the QR to check themselves in. This page is only visible to event organisers.
        </p>

        <Card className="mt-6 p-4">
          <SectionTitle>Attendees</SectionTitle>
          {registrations.length === 0 ? (
            <EmptyState
              icon={User}
              title="No approved attendees yet"
              body="Approved registrations will appear here."
            />
          ) : (
            <div className="space-y-2">
              {registrations.map((registration) => {
                const user = getUser(db, registration.userId);
                if (!user) return null;
                const done = Boolean(registration.checkedInAt);
                return (
                  <div
                    key={registration.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <Avatar name={user.name} src={user.avatar} color={colorFor(user.name)} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-navy">{user.name}</p>
                      <p className="text-xs text-slate-500">
                        {user.grade} · {done ? "Checked in" : "Not checked in"}
                      </p>
                    </div>
                    <ActionForm action={checkInAttendee}>
                      <input type="hidden" name="eventId" value={event.id} />
                      <input type="hidden" name="token" value={token} />
                      <input type="hidden" name="regId" value={registration.id} />
                      <input type="hidden" name="mode" value="organiser" />
                      {done ? (
                        <>
                          <input type="hidden" name="undo" value="1" />
                          <button className={btnOutline}>Undo</button>
                        </>
                      ) : (
                        <button className={btnPrimary}>Check in</button>
                      )}
                    </ActionForm>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </Card>
    </div>
  );
}
