import type {
  CampusEvent,
  Membership,
  Organisation,
  Registration,
  Thread,
  VolunteerOpportunity,
  VolunteerSignup,
} from "./types";
import { validateUploadMeta } from "./validation";

/** Pure permission/policy helpers, kept separate so they can be unit tested. */

export function isConversationParticipant(
  participantIds: readonly string[] | undefined,
  userId: string,
): boolean {
  return Boolean(participantIds?.includes(userId));
}

export function isBlockedBy(
  blocked: readonly { blockerId: string; blockedId: string }[] | undefined,
  blockerId: string,
  blockedId: string,
): boolean {
  return Boolean(blocked?.some((b) => b.blockerId === blockerId && b.blockedId === blockedId));
}

export function isBlockedEitherWay(
  blocked: readonly { blockerId: string; blockedId: string }[] | undefined,
  a: string,
  b: string,
): boolean {
  return isBlockedBy(blocked, a, b) || isBlockedBy(blocked, b, a);
}

/**
 * Counts registrations that occupy a seat: approved and pending.
 * Cancelled/rejected/waitlisted registrations do not.
 */
export function seatsTaken(registrations: readonly Pick<Registration, "status">[]): number {
  return registrations.filter((r) => r.status === "approved" || r.status === "pending").length;
}

/**
 * Returns true when no more seats are available for new registrations.
 * Pending + approved registrations count toward capacity.
 */
export function isEventFull(
  event: Pick<CampusEvent, "capacity">,
  registrations: readonly Pick<Registration, "status">[],
): boolean {
  return seatsTaken(registrations) >= event.capacity;
}

/**
 * Capacity check for approving an existing pending registration. Only already
 * approved registrations block approval; a pending seat (including the one
 * being approved) does not block itself.
 */
export function approvalError(
  event: Pick<CampusEvent, "capacity">,
  otherRegistrations: readonly Pick<Registration, "status">[],
): string | null {
  const approved = otherRegistrations.filter((r) => r.status === "approved").length;
  if (approved >= event.capacity) {
    return "The event is full. Reject or wait for a cancellation.";
  }
  return null;
}

/**
 * Returns an error message when a student may not register, or null when the
 * registration request is acceptable (`now` is injectable for tests). A full
 * event no longer errors — it queues the registration on the waitlist.
 */
export function registrationError(
  event: Pick<
    CampusEvent,
    "status" | "startsAt" | "endsAt" | "regDeadline" | "capacity" | "approvalRequired"
  >,
  registrations: readonly Pick<Registration, "status">[],
  now = Date.now(),
): string | null {
  const result = registrationOutcome(event, registrations, now);
  return result.ok ? null : result.error;
}

export function canPostInThread(
  thread: Pick<Thread, "visibility" | "postPolicy">,
  opts: { isLeader: boolean; isMember: boolean },
): boolean {
  if (thread.postPolicy === "adminOnly" && !opts.isLeader) return false;
  if (thread.visibility === "members" && !opts.isMember && !opts.isLeader) return false;
  return true;
}

export function canSeeThread(
  thread: Pick<Thread, "visibility">,
  opts: { isLeader: boolean; isMember: boolean },
): boolean {
  if (thread.visibility === "public") return true;
  return opts.isLeader || opts.isMember;
}

/** Mirrors the server-side upload check so the UI can fail fast too. */
export function uploadError(size: number, type: string, maxBytes: number): string | null {
  const result = validateUploadMeta(size, type, maxBytes);
  return result.ok ? null : result.error;
}

/**
 * Waitlist entries with FIFO order. `when` picks the timestamp to order by
 * (`createdAt` for registrations/signups, `requestedAt` for memberships).
 */
export function waitlistEntries<T extends { status: string }>(
  items: readonly T[],
  when: (item: T) => number,
): T[] {
  const waitlist = items.filter((item) => item.status === "waitlisted");
  return waitlist.sort((a, b) => when(a) - when(b));
}

/** The next entry to promote when a seat frees up, or undefined when the waitlist is empty. */
export function pickForPromotion<T extends { status: string }>(
  items: readonly T[],
  when: (item: T) => number,
): T | undefined {
  return waitlistEntries(items, when)[0];
}

/**
 * Copy for the notification sent when a waitlisted student is promoted into a
 * freed event seat. The wording depends on whether the seat is confirmed
 * immediately or still needs the organiser's approval.
 */
export function promotionMessage(
  eventTitle: string,
  status: "approved" | "pending",
): { title: string; body: string } {
  if (status === "pending") {
    return {
      title: "A spot opened up",
      body: `A place opened up for ${eventTitle}. Your spot is reserved and is waiting for the organiser's approval.`,
    };
  }
  return {
    title: "Spot confirmed 🎉",
    body: `A place just opened up for ${eventTitle} — you're off the waitlist and in.`,
  };
}

/**
 * Where a new event registration lands. Full events no longer reject: the
 * requester is waitlisted and promoted automatically when a seat frees up.
 */
export type RegistrationOutcome =
  { ok: true; status: "approved" | "pending" | "waitlisted" } | { ok: false; error: string };

export function registrationOutcome(
  event: Pick<
    CampusEvent,
    "status" | "startsAt" | "endsAt" | "regDeadline" | "capacity" | "approvalRequired"
  >,
  registrations: readonly Pick<Registration, "status">[],
  now = Date.now(),
): RegistrationOutcome {
  if (event.status !== "open") return { ok: false, error: "Registration is closed for this event." };
  if (now >= event.startsAt || now >= event.endsAt) {
    return { ok: false, error: "This event has already started." };
  }
  if (now > event.regDeadline) return { ok: false, error: "The registration deadline has passed." };
  if (isEventFull(event, registrations)) return { ok: true, status: "waitlisted" };
  return { ok: true, status: event.approvalRequired ? "pending" : "approved" };
}

/** Internal capacities occupied by confirmed volunteer signups. */
export function volunteerSlotsTaken(signups: readonly Pick<VolunteerSignup, "status">[]): number {
  return signups.filter((s) => s.status === "confirmed").length;
}

export function isVolunteerFull(
  opportunity: Pick<VolunteerOpportunity, "slots">,
  signups: readonly Pick<VolunteerSignup, "status">[],
): boolean {
  return volunteerSlotsTaken(signups) >= opportunity.slots;
}

/** Full volunteer shifts queue new volunteers instead of rejecting them. */
export function volunteerOutcome(
  opportunity: Pick<VolunteerOpportunity, "slots">,
  signups: readonly Pick<VolunteerSignup, "status">[],
): "confirmed" | "waitlisted" {
  return isVolunteerFull(opportunity, signups) ? "waitlisted" : "confirmed";
}

/** True when the club roster is at its optional member cap. */
export function orgCapacityReached(
  org: Pick<Organisation, "memberCapacity">,
  approvedCount: number,
): boolean {
  return typeof org.memberCapacity === "number" && approvedCount >= org.memberCapacity;
}

/** Where a new membership request lands when the club has a roster cap. */
export function membershipOutcome(
  org: Pick<Organisation, "memberCapacity">,
  approvedCount: number,
): "pending" | "waitlisted" {
  return orgCapacityReached(org, approvedCount) ? "waitlisted" : "pending";
}

/** Blocks approving a membership request once the roster is at capacity. */
export function orgRosterError(
  org: Pick<Organisation, "memberCapacity">,
  approvedCount: number,
): string | null {
  if (orgCapacityReached(org, approvedCount)) {
    return "The roster is full. Waitlist members are promoted automatically when a spot opens.";
  }
  return null;
}

/**
 * Pure check-in validation. Returns an error message when check-in is not
 * allowed, or null when it is. `now` is injectable for tests.
 *
 * Rules:
 * - token must match the event's checkInToken
 * - registration must exist and be "approved"
 * - event must be within the check-in window: 1 hour before start until end
 * - attendee must not already be checked in
 */
export function checkInError({
  event,
  token,
  registration,
  now,
}: {
  event: Pick<CampusEvent, "startsAt" | "endsAt" | "checkInToken">;
  token: string;
  registration: Pick<Registration, "status" | "checkedInAt"> | undefined;
  now: number;
}): string | null {
  if (!event.checkInToken || token !== event.checkInToken) {
    return "Invalid check-in code.";
  }
  if (!registration) {
    return "You are not registered for this event.";
  }
  if (registration.status !== "approved") {
    return "Your registration is not approved yet.";
  }
  const oneHourBefore = event.startsAt - 60 * 60 * 1000;
  if (now < oneHourBefore) {
    return "Check-in opens 1 hour before the event starts.";
  }
  if (now > event.endsAt) {
    return "The event has already ended.";
  }
  if (registration.checkedInAt) {
    return "Already checked in.";
  }
  return null;
}
