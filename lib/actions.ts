"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  activeMembership,
  canAnnounce,
  ensureEventCheckInToken,
  getDb,
  getEvent,
  getOrg,
  getTeam,
  getThread,
  getUser,
  isCouncilLevel,
  isLeaderOf,
  isPrincipal,
  membershipOf,
  myRegistration,
  nid,
  orgMemberCount,
  pushNotif,
  touch,
} from "./db";
import { getCurrentUserId } from "./auth";
import type {
  ActionResult,
  DB,
  Organisation,
  PostKind,
  ReportReason,
  ResourceCategory,
  SchoolUser,
  VoiceProfile,
} from "./types";
import { EXAM_TYPES, GRADE_LEVELS } from "./types";
import {
  approvalError,
  canPostInThread,
  checkInError,
  isBlockedBy,
  isConversationParticipant,
  isEventFull,
  isVolunteerFull,
  membershipOutcome,
  orgCapacityReached,
  orgRosterError,
  pickForPromotion,
  promotionMessage,
  registrationOutcome,
  volunteerOutcome,
  waitlistEntries,
} from "./policy";
import { CANTEEN_PICKUP_SLOTS, priceCart } from "./canteen";
import { voiceParamsFor } from "./voice";
import {
  AUDIO_MIME,
  IMAGE_DATA_URL,
  IMAGE_MIME,
  LIMITS,
  MAX_MESSAGE_UPLOAD,
  MAX_POST_UPLOAD,
  MAX_SERVICE_IMAGE,
  PDF_DATA_URL,
  RESOURCE_MIME,
  VOICE_DATA_URL,
  cleanList,
  cleanText,
  dataUrlMime,
  formatBytes,
  safeRedirect,
  sniffBinaryMime,
  validateAvatar,
  validateHttpUrl,
  validateServicePhoto,
  validateUploadMeta,
} from "./validation";

const ok = (): ActionResult => ({ ok: true });
const fail = (error: string): ActionResult => ({ ok: false, error });

/** Category covers for events created in the demo, so no event is ever blank. */
const EVENT_COVERS: Record<string, string> = {
  Sports: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1200&q=80",
  Cultural: "https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?w=1200&q=80",
  Academic: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1200&q=80",
  Technology: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&q=80",
  Competition: "https://images.unsplash.com/photo-1552664730-d307ca884978?w=1200&q=80",
  Workshop: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=1200&q=80",
  Volunteering: "https://images.unsplash.com/photo-1559027615-cd4628902d4a?w=1200&q=80",
  Celebration: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=80",
  Meeting: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&q=80",
};

const TEAM_COVER = "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1200&q=80";

async function me(db: DB): Promise<SchoolUser> {
  const uid = await getCurrentUserId();
  const user = uid ? getUser(db, uid) : null;
  if (!user) redirect("/login");
  return user;
}

type UploadResult =
  | { ok: true; dataUrl: string; name: string; size: number; mime: string; kind: "image" | "file" | "voice" }
  | { ok: false; error: string };

async function readUpload(file: File, maxBytes: number): Promise<UploadResult> {
  const check = validateUploadMeta(file.size, file.type, maxBytes);
  if (!check.ok) return check;

  const buffer = Buffer.from(await file.arrayBuffer());
  // Extension-based MIME types are easy to spoof; verify images and PDFs.
  if (check.type.startsWith("image/") || check.type === "application/pdf") {
    const sniffed = sniffBinaryMime(buffer);
    if (sniffed !== check.type) {
      return { ok: false, error: "The file contents don't match its type. Choose a real image or PDF." };
    }
  }
  const kind = IMAGE_MIME.has(check.type) ? "image" : AUDIO_MIME.has(check.type) ? "voice" : "file";
  return {
    ok: true,
    dataUrl: `data:${check.type};base64,${buffer.toString("base64")}`,
    name: file.name || "Attachment",
    size: file.size,
    mime: check.type,
    kind,
  };
}

function dataUrlSize(value: string): number {
  const comma = value.indexOf(",");
  if (comma < 0) return 0;
  return Math.floor((value.length - comma - 1) * 0.75);
}

/* ---- core actions ---- */

export async function createPost(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);

  const content = cleanText(fd.get("content"), LIMITS.post);
  const kinds: PostKind[] = ["general", "announcement", "event", "opportunity", "achievement"];
  const kindIn = String(fd.get("kind") ?? "general") as PostKind;
  const kind: PostKind = kinds.includes(kindIn) ? kindIn : "general";

  const official = String(fd.get("official")) === "on" && canAnnounce(db, user.id);
  const asOrg = cleanText(fd.get("asOrg"), 80);
  const authorOrgId = asOrg && isLeaderOf(db, user.id, asOrg) ? asOrg : undefined;
  const eventId = db.events.some((event) => event.id === fd.get("eventId"))
    ? String(fd.get("eventId"))
    : undefined;

  let attachment = String(fd.get("attachment") ?? "").trim();
  let attachmentType = String(fd.get("attachmentType") ?? "");
  let attachmentName: string | undefined;
  let attachmentSize: number | undefined;
  let attachmentMime: string | undefined;
  let linkTitle: string | undefined;
  let linkDescription: string | undefined;

  const uploaded = fd.get("attachmentFile");
  if (uploaded instanceof File && uploaded.size > 0) {
    const read = await readUpload(uploaded, MAX_POST_UPLOAD);
    if (!read.ok) return fail(read.error);
    attachment = read.dataUrl;
    attachmentType = read.kind === "image" ? "image" : "file";
    attachmentName = read.name;
    attachmentSize = read.size;
    attachmentMime = read.mime;
  }

  if (attachmentType === "link") {
    if (!attachment) return fail("Paste a link before publishing.");
    const link = validateHttpUrl(attachment);
    if (!link.ok) return fail(link.error);
    attachment = link.url;
    linkTitle = cleanText(fd.get("linkTitle"), LIMITS.linkTitle) || undefined;
    linkDescription = cleanText(fd.get("linkDescription"), LIMITS.linkDescription) || undefined;
    attachmentMime = undefined;
  } else if (attachmentType === "image" || attachmentType === "file") {
    if (!attachment) {
      attachmentType = "";
    } else if (attachment.startsWith("data:")) {
      if (!IMAGE_DATA_URL.test(attachment) && !PDF_DATA_URL.test(attachment)) {
        return fail("That attachment type isn't allowed.");
      }
      attachmentMime = dataUrlMime(attachment);
      attachmentSize = attachmentSize ?? dataUrlSize(attachment);
    } else if (!attachment.startsWith("https://")) {
      return fail("Attachments must be an uploaded file or an https:// image.");
    }
  } else {
    attachmentType = "";
  }

  if (!attachment) attachmentType = "";
  if (!content && !attachment) {
    return fail("Write something or attach a photo, file or link.");
  }

  db.posts.unshift({
    id: nid("p"),
    schoolId: user.schoolId,
    authorUserId: authorOrgId ? undefined : user.id,
    authorOrgId,
    kind,
    official,
    pinned: false,
    content,
    attachment: attachment || undefined,
    attachmentType: attachment ? (attachmentType as "image" | "file" | "link") : undefined,
    attachmentName,
    attachmentSize,
    attachmentMime,
    linkTitle,
    linkDescription,
    eventId,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function deletePost(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("postId") ?? "");
  const post = db.posts.find((p) => p.id === id);
  if (!post) return fail("That post no longer exists.");

  const canDelete =
    post.authorUserId === user.id || (post.authorOrgId && isLeaderOf(db, user.id, post.authorOrgId));
  if (!canDelete) return fail("You can't delete this post.");

  db.posts = db.posts.filter((p) => p.id !== id);
  db.comments = db.comments.filter((c) => c.postId !== id);
  db.likes = db.likes.filter((l) => l.postId !== id);
  db.saved = db.saved.filter((s) => s.postId !== id);
  touch();
  return ok();
}

export async function toggleLike(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const postId = String(fd.get("postId") ?? "");
  if (!db.posts.some((p) => p.id === postId)) return fail("That post no longer exists.");

  const existing = db.likes.find((l) => l.postId === postId && l.userId === user.id);
  if (existing) db.likes = db.likes.filter((l) => l !== existing);
  else db.likes.push({ postId, userId: user.id });
  touch();
  return ok();
}

export async function toggleSave(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const postId = String(fd.get("postId") ?? "");
  if (!db.posts.some((p) => p.id === postId)) return fail("That post no longer exists.");

  const existing = db.saved.find((s) => s.postId === postId && s.userId === user.id);
  if (existing) db.saved = db.saved.filter((s) => s !== existing);
  else db.saved.push({ postId, userId: user.id });
  touch();
  return ok();
}

export async function addComment(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const postId = String(fd.get("postId") ?? "");
  const content = cleanText(fd.get("content"), LIMITS.comment);
  if (!db.posts.some((p) => p.id === postId)) return fail("That post no longer exists.");
  if (!content) return fail("Write a comment first.");

  db.comments.push({ id: nid("c"), postId, userId: user.id, content, createdAt: Date.now() });
  touch();
  return ok();
}

export async function reportPost(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const postId = String(fd.get("postId") ?? "");
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return fail("That post no longer exists.");
  if (post.authorUserId === user.id) return fail("You can't report your own post.");
  if (post.reported) return fail("This post has already been reported.");

  post.reported = true;
  db.suggestions.unshift({
    id: nid("g"),
    userId: user.id,
    kind: "report",
    title: `Content report: "${post.content.slice(0, 50)}…"`,
    body: `Reported by ${user.name}. Post id ${post.id}.`,
    status: "under_review",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

/* ---- communities ---- */

export async function requestMembership(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const orgId = String(fd.get("orgId") ?? "");
  const org = getOrg(db, orgId);
  if (!org) return fail("That organisation no longer exists.");

  const state = activeMembership(db, orgId, user.id);
  if (state === "member") return fail("You're already a member.");
  if (state === "pending") return fail("Your request is already pending.");
  if (state === "waitlisted") return fail("You're already on the waitlist for this club.");

  const status = membershipOutcome(org, orgMemberCount(db, org));
  db.memberships.push({
    id: nid("m"),
    orgId,
    userId: user.id,
    status,
    requestedAt: Date.now(),
  });
  if (status === "waitlisted") {
    pushNotif(
      db,
      user.id,
      "membership",
      `Added to the waitlist for ${org.name}`,
      "The club's roster is full. We'll promote you automatically when a spot opens up.",
      `/communities/${org.slug}`,
    );
  }
  touch();
  return ok();
}

/** Lets a signed-in student leave a club, or leave its waitlist. */
export async function leaveMembership(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const orgId = String(fd.get("orgId") ?? "");
  const org = getOrg(db, orgId);
  if (!org) return fail("That organisation no longer exists.");

  const membership = membershipOf(db, orgId, user.id);
  if (!membership) return fail("You aren't a member of this club.");
  if (membership.status !== "approved" && membership.status !== "waitlisted") {
    return fail("You aren't a member of this club.");
  }

  const freedSeat = membership.status === "approved";
  membership.status = "left";
  membership.decidedAt = Date.now();
  if (freedSeat) promoteNextOrgWaitlisted(db, org);
  touch();
  return ok();
}

export async function decideMembership(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("membershipId") ?? "");
  const decision = String(fd.get("decision") ?? "");
  if (!["approve", "reject", "remove"].includes(decision)) return fail("Unknown decision.");

  const membership = db.memberships.find((m) => m.id === id);
  if (!membership) return fail("That request no longer exists.");
  if (
    membership.status !== "pending" &&
    membership.status !== "approved" &&
    membership.status !== "waitlisted"
  ) {
    return fail("That request has already been handled.");
  }
  if (!isLeaderOf(db, user.id, membership.orgId)) {
    return fail("Only organisation leaders can manage members.");
  }

  const org = getOrg(db, membership.orgId);
  if (!org) return fail("That organisation no longer exists.");

  if (decision === "remove") {
    if (membership.status !== "approved") return fail("That member isn't approved.");
    membership.status = "left";
    pushNotif(
      db,
      membership.userId,
      "membership",
      `Removed from ${org.name}`,
      `Your membership was removed by ${org.name} leadership.`,
      `/communities/${org.slug}`,
    );
    // A roster spot was just freed — promote the next waitlisted student.
    promoteNextOrgWaitlisted(db, org);
    touch();
    return ok();
  }

  if (membership.status === "approved") return fail("That member has already been approved.");
  const wasWaitlisted = membership.status === "waitlisted";

  if (decision === "approve") {
    const error = orgRosterError(org, orgMemberCount(db, org));
    if (error) return fail(error);
  }

  membership.status = decision === "approve" ? "approved" : "rejected";
  membership.decidedAt = Date.now();
  membership.decidedBy = user.id;
  if (decision === "approve") {
    pushNotif(
      db,
      membership.userId,
      "membership",
      wasWaitlisted ? "A spot opened up 🎉" : "Membership approved ✅",
      wasWaitlisted
        ? `You've been promoted off the waitlist at ${org.name} — you're a member now.`
        : `You are now a member of ${org.name}. Welcome!`,
      `/communities/${org.slug}`,
    );
  } else {
    pushNotif(
      db,
      membership.userId,
      "membership",
      "Membership application declined",
      `${org.name} could not accept your request.`,
      `/communities/${org.slug}`,
    );
  }
  touch();
  return ok();
}

/* ---- eventhub ---- */

export async function registerEvent(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const eventId = String(fd.get("eventId") ?? "");
  const action = String(fd.get("action") ?? "register");
  const event = getEvent(db, eventId);
  if (!event) return fail("That event no longer exists.");

  if (action === "cancel") {
    const registration = myRegistration(db, eventId, user.id);
    if (!registration) return fail("You aren't registered for this event.");
    if (event.status !== "open") return fail("This event is closed.");
    if (registration.status !== "cancelled") {
      const freedSeat = registration.status !== "waitlisted";
      registration.status = "cancelled";
      registration.decidedAt = Date.now();
      if (freedSeat) promoteNextEventWaitlisted(db, event);
    }
    touch();
    return ok();
  }

  if (action !== "register") return fail("Unknown registration action.");
  if (myRegistration(db, eventId, user.id)) return fail("You're already registered or on the waitlist.");

  const outcome = registrationOutcome(
    event,
    db.registrations.filter((r) => r.eventId === eventId),
  );
  if (!outcome.ok) return fail(outcome.error);

  db.registrations.push({
    id: nid("r"),
    eventId,
    userId: user.id,
    status: outcome.status,
    createdAt: Date.now(),
    decidedAt: outcome.status === "waitlisted" ? undefined : Date.now(),
  });
  if (outcome.status === "waitlisted") {
    pushNotif(
      db,
      user.id,
      "registration",
      `Added to the waitlist for ${event.title}`,
      "The event is full. We'll confirm your spot automatically when a seat frees up.",
      `/events/${eventId}`,
    );
  } else {
    pushNotif(
      db,
      user.id,
      "registration",
      outcome.status === "approved" ? "Registration confirmed ✅" : "Registration submitted",
      outcome.status === "approved"
        ? `Your spot for ${event.title} is confirmed.`
        : `Your registration for ${event.title} is awaiting organiser approval.`,
      `/events/${eventId}`,
    );
  }
  touch();
  return ok();
}

export async function decideRegistration(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("regId") ?? "");
  const decision = String(fd.get("decision") ?? "");
  if (!["approve", "reject"].includes(decision)) return fail("Unknown decision.");

  const registration = db.registrations.find((r) => r.id === id);
  if (!registration) return fail("That registration no longer exists.");
  if (registration.status !== "pending" && registration.status !== "waitlisted") {
    return fail("That registration was already handled.");
  }

  const event = getEvent(db, registration.eventId);
  if (!event) return fail("That event no longer exists.");

  const allowed = event.createdBy === user.id || isLeaderOf(db, user.id, event.orgId);
  if (!allowed) return fail("Only the organiser can approve registrations.");

  if (decision === "approve") {
    const error = approvalError(
      event,
      db.registrations.filter((r) => r.eventId === event.id && r.id !== id),
    );
    if (error) return fail(error);
  }

  const wasPending = registration.status === "pending";
  registration.status = decision === "approve" ? "approved" : "rejected";
  registration.decidedAt = Date.now();
  if (decision === "approve" && wasPending) {
    pushNotif(
      db,
      registration.userId,
      "registration",
      "Registration approved ✅",
      `Your registration for ${event.title} is confirmed.`,
      `/events/${event.id}`,
    );
  } else if (decision === "reject" && wasPending) {
    pushNotif(
      db,
      registration.userId,
      "registration",
      "Registration declined",
      "The organiser could not confirm your spot.",
      `/events/${event.id}`,
    );
    // A pending seat was just released — promote the next waitlisted student.
    promoteNextEventWaitlisted(db, event);
  } else if (decision === "approve") {
    pushNotif(
      db,
      registration.userId,
      "registration",
      `You're off the waitlist 🎉`,
      `A spot opened up at ${event.title} — your attendance is confirmed.`,
      `/events/${event.id}`,
    );
  } else {
    pushNotif(
      db,
      registration.userId,
      "registration",
      "Removed from the waitlist",
      `You were removed from the waitlist for ${event.title}.`,
      `/events/${event.id}`,
    );
  }
  touch();
  return ok();
}

/** Auto-promote the next event waitlist entry into a freed seat and notify them. */
function promoteNextEventWaitlisted(
  db: DB,
  event: { id: string; title: string; capacity: number; approvalRequired: boolean },
): void {
  const pool = db.registrations.filter((r) => r.eventId === event.id);
  const next = pickForPromotion(pool, (r) => r.createdAt);
  if (!next) return;

  // Defensive: a seat was just freed, but make sure confirming really fits.
  const others = pool.filter((r) => r.id !== next.id);
  if (isEventFull({ capacity: event.capacity }, others)) return;

  const status = event.approvalRequired ? "pending" : "approved";
  next.status = status;
  next.decidedAt = Date.now();
  const message = promotionMessage(event.title, status);
  pushNotif(db, next.userId, "registration", message.title, message.body, `/events/${event.id}`);
}

/** Auto-promote the next volunteer waitlist entry into a freed slot and notify them. */
function promoteNextVolunteerWaitlisted(
  db: DB,
  opportunity: { id: string; title: string; slots: number },
): void {
  const signups = (db.volunteerSignups || []).filter((s) => s.opportunityId === opportunity.id);
  if (isVolunteerFull({ slots: opportunity.slots }, signups)) return;
  const next = pickForPromotion(signups, (s) => s.createdAt);
  if (!next) return;

  next.status = "confirmed";
  pushNotif(
    db,
    next.userId,
    "registration",
    "You're off the volunteer waitlist 🎉",
    `A slot just opened up for ${opportunity.title} — you're confirmed.`,
    "/volunteer",
  );
}

/** Auto-promote the next club waitlist entry into a freed roster spot and notify them. */
function promoteNextOrgWaitlisted(db: DB, org: Organisation): void {
  if (orgCapacityReached(org, orgMemberCount(db, org))) return;
  const next = pickForPromotion(
    db.memberships.filter((m) => m.orgId === org.id),
    (m) => m.requestedAt,
  );
  if (!next) return;

  next.status = "approved";
  next.decidedAt = Date.now();
  pushNotif(
    db,
    next.userId,
    "membership",
    `A spot opened up at ${org.name} 🎉`,
    "You've been promoted off the club's waitlist — you're a member now.",
    `/communities/${org.slug}`,
  );
}

export async function checkInAttendee(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const eventId = String(fd.get("eventId") ?? "");
  const token = String(fd.get("token") ?? "");
  const mode = String(fd.get("mode") ?? "self"); // "self" or "organiser"

  const event = getEvent(db, eventId);
  if (!event) return fail("That event no longer exists.");

  // Lazy-generate the secret check-in token for events created by an older build.
  ensureEventCheckInToken(event);

  if (mode === "organiser") {
    const isOrganiser = event.createdBy === user.id || isLeaderOf(db, user.id, event.orgId);
    if (!isOrganiser) return fail("Only the organiser can check in attendees manually.");

    const regId = String(fd.get("regId") ?? "");
    if (!regId) return fail("No registration specified.");
    const registration = db.registrations.find((r) => r.id === regId && r.eventId === eventId);
    if (!registration) return fail("That registration does not exist for this event.");
    if (registration.status !== "approved") {
      return fail("Only approved registrations can be checked in.");
    }

    if (String(fd.get("undo") ?? "") === "1") {
      if (!registration.checkedInAt) return fail("That attendee is not checked in.");
      registration.checkedInAt = undefined;
      touch();
      return ok();
    }

    if (registration.checkedInAt) return fail("Already checked in.");
    registration.checkedInAt = Date.now();
    touch();
    return ok();
  }

  // Self check-in: validate the QR token, event window and registration status.
  const registration = db.registrations.find((r) => r.eventId === eventId && r.userId === user.id);
  const error = checkInError({ event, token, registration, now: Date.now() });
  if (error) return fail(error);

  // checkInError guarantees an approved, not-yet-checked-in registration.
  registration!.checkedInAt = Date.now();
  touch();
  return ok();
}

export async function postEventUpdate(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const eventId = String(fd.get("eventId") ?? "");
  const content = cleanText(fd.get("content"), LIMITS.post);
  const event = getEvent(db, eventId);
  if (!event) return fail("That event no longer exists.");
  if (!content) return fail("Write an update first.");
  if (event.createdBy !== user.id && !isLeaderOf(db, user.id, event.orgId)) {
    return fail("Only the organiser can post updates.");
  }

  db.posts.unshift({
    id: nid("p"),
    schoolId: user.schoolId,
    authorUserId: event.orgId ? undefined : user.id,
    authorOrgId: event.orgId,
    kind: "event",
    eventId,
    content: `📣 ${event.title} — update from organiser: ${content}`,
    createdAt: Date.now(),
  });
  db.registrations
    .filter((r) => r.eventId === eventId && r.status === "approved" && r.userId !== user.id)
    .forEach((r) =>
      pushNotif(
        db,
        r.userId,
        "event_update",
        `Event update: ${event.title}`,
        content.slice(0, 80),
        `/events/${eventId}`,
      ),
    );
  touch();
  return ok();
}

export async function createOrgEvent(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const orgId = String(fd.get("orgId") ?? "");
  if (!isLeaderOf(db, user.id, orgId)) return fail("Only organisation leaders can create events.");

  const org = getOrg(db, orgId);
  if (!org) return fail("That organisation no longer exists.");

  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.post);
  if (!title) return fail("Give the event a title.");

  const startsAt = new Date(String(fd.get("startsAt") ?? "")).getTime();
  if (Number.isNaN(startsAt)) return fail("Choose a valid start date and time.");

  const endsRaw = new Date(String(fd.get("endsAt") ?? "")).getTime();
  const deadlineRaw = new Date(String(fd.get("regDeadline") ?? "")).getTime();
  const endsAt = Number.isNaN(endsRaw) ? startsAt + 2 * 3_600_000 : endsRaw;
  const regDeadline = Number.isNaN(deadlineRaw) ? startsAt - 86_400_000 : deadlineRaw;
  if (endsAt < startsAt) return fail("The end time must be after the start time.");
  if (regDeadline > startsAt) return fail("The registration deadline must be before the event starts.");

  const capacity = Math.min(10_000, Math.max(1, Number(fd.get("capacity") ?? 50) || 50));
  const category = cleanText(fd.get("category"), 40) || "Meeting";
  // Every event needs a real cover; category-based defaults keep the demo visual.
  const cover = EVENT_COVERS[category] ?? EVENT_COVERS.Meeting;

  const event = {
    id: nid("e"),
    schoolId: user.schoolId,
    orgId,
    title,
    description,
    category,
    cover,
    venue: cleanText(fd.get("venue"), 120) || "TBC",
    startsAt,
    endsAt,
    regDeadline,
    capacity,
    eligibility: cleanText(fd.get("eligibility"), 120) || "All students",
    approvalRequired: String(fd.get("approvalRequired")) === "on",
    status: "open" as const,
    createdBy: user.id,
    checkInToken: crypto.randomUUID().slice(0, 8),
  };
  db.events.push(event);
  db.memberships
    .filter((m) => m.orgId === orgId && m.status === "approved" && m.userId !== user.id)
    .forEach((m) =>
      pushNotif(
        db,
        m.userId,
        "event",
        `New event from ${org.name}`,
        `${title} — see details`,
        `/events/${event.id}`,
      ),
    );
  touch();
  return ok();
}

/* ---- teamfinder ---- */

export async function createTeam(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.post);
  if (!title) return fail("Give your team a title.");

  const eventIdRaw = String(fd.get("eventId") ?? "");
  const eventId = db.events.some((event) => event.id === eventIdRaw) ? eventIdRaw : undefined;
  const positions = Math.min(10, Math.max(2, Number(fd.get("positions") ?? 3) || 3));

  db.teams.push({
    id: nid("t"),
    schoolId: user.schoolId,
    creatorId: user.id,
    eventId,
    title,
    description,
    skills: cleanList(fd.get("skills")),
    positions,
    status: "open",
    cover: TEAM_COVER,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function applyTeam(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const teamId = String(fd.get("teamId") ?? "");
  const team = getTeam(db, teamId);
  if (!team) return fail("That team no longer exists.");
  if (team.creatorId === user.id) return fail("You can't apply to your own team.");
  if (team.status !== "open") return fail("This team is closed.");

  const existing = db.teamApps.find(
    (a) => a.teamId === teamId && a.userId === user.id && (a.status === "pending" || a.status === "accepted"),
  );
  if (existing) return fail("You already have an active application for this team.");

  db.teamApps.push({
    id: nid("ta"),
    teamId,
    userId: user.id,
    status: "pending",
    appliedAt: Date.now(),
    message: cleanText(fd.get("message"), LIMITS.teamMessage) || undefined,
  });
  pushNotif(
    db,
    team.creatorId,
    "team",
    "New team application",
    `${user.name} applied to "${team.title}".`,
    "/teams",
  );
  touch();
  return ok();
}

export async function withdrawTeamApp(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("appId") ?? "");
  const application = db.teamApps.find((a) => a.id === id);
  if (!application || application.userId !== user.id) return fail("That application no longer exists.");
  if (application.status !== "pending") return fail("Only pending applications can be withdrawn.");

  application.status = "withdrawn";
  touch();
  return ok();
}

export async function decideTeamApp(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("appId") ?? "");
  const decision = String(fd.get("decision") ?? "");
  if (!["accept", "reject"].includes(decision)) return fail("Unknown decision.");

  const application = db.teamApps.find((a) => a.id === id);
  if (!application || application.status !== "pending") {
    return fail("That application is no longer pending.");
  }
  const team = getTeam(db, application.teamId);
  if (!team || team.creatorId !== user.id) return fail("Only the team owner can decide.");

  const accepted = decision === "accept";
  application.status = accepted ? "accepted" : "rejected";
  pushNotif(
    db,
    application.userId,
    "team",
    accepted ? "Team application accepted 🎉" : "Application not accepted",
    accepted
      ? `${user.name} added you to "${team.title}".`
      : `Your application for "${team.title}" was not accepted.`,
    "/teams",
  );
  touch();
  return ok();
}

/* ---- feedback / council ---- */

export async function submitSuggestion(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const body = cleanText(fd.get("body"), LIMITS.suggestion);
  if (!title) return fail("Give your suggestion a title.");
  if (!body) return fail("Explain your idea before sending it.");

  db.suggestions.unshift({
    id: nid("g"),
    userId: user.id,
    kind: "suggestion",
    title,
    body,
    status: "submitted",
    createdAt: Date.now(),
  });
  new Set(
    db.userRoles
      .filter((r) => ["council_member", "council_president", "principal"].includes(r.role))
      .map((r) => r.userId),
  ).forEach((id) =>
    pushNotif(db, id, "suggestion", "New suggestion submitted", `"${title}" by ${user.name}.`, "/council"),
  );
  touch();
  return ok();
}

export async function reviewSuggestion(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("id") ?? "");
  const decision = String(fd.get("decision") ?? "");
  const response = cleanText(fd.get("response"), LIMITS.response);
  if (!["approve", "forward", "reject"].includes(decision)) return fail("Unknown decision.");

  const suggestion = db.suggestions.find((s) => s.id === id && s.kind === "suggestion");
  if (!suggestion) return fail("That suggestion no longer exists.");
  if (!isCouncilLevel(db, user.id) && !isPrincipal(db, user.id)) {
    return fail("Only council members can review suggestions.");
  }
  if (!["under_review", "submitted", "forwarded_to_principal"].includes(suggestion.status)) {
    return fail("That suggestion was already reviewed.");
  }
  if (decision === "forward" && suggestion.status === "forwarded_to_principal") {
    return fail("This suggestion is already with the principal.");
  }

  suggestion.status =
    decision === "approve" ? "approved" : decision === "forward" ? "forwarded_to_principal" : "rejected";
  suggestion.response = response || undefined;
  suggestion.reviewedBy = user.id;
  suggestion.reviewedAt = Date.now();

  const label =
    decision === "approve"
      ? "Your suggestion was approved ✅"
      : decision === "forward"
        ? "Forwarded to principal"
        : "Your suggestion was reviewed";
  pushNotif(
    db,
    suggestion.userId,
    "suggestion",
    label,
    response || "Council updated your suggestion.",
    "/council",
  );
  touch();
  return ok();
}

export async function resolveReport(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("id") ?? "");
  const report = db.suggestions.find((s) => s.id === id && s.kind === "report");
  if (!report) return fail("That report no longer exists.");
  if (!isCouncilLevel(db, user.id)) return fail("Only council members can resolve reports.");
  if (report.status === "resolved") return fail("That report is already resolved.");

  report.status = "resolved";
  report.reviewedBy = user.id;
  report.reviewedAt = Date.now();
  pushNotif(db, report.userId, "report", "Report resolved", "Council reviewed your report.", "/council");
  touch();
  return ok();
}

/* ---- notifications ---- */

export async function markRead(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const notification = db.notifications.find(
    (n) => n.id === String(fd.get("id") ?? "") && n.userId === user.id,
  );
  if (!notification) return fail("That notification no longer exists.");
  notification.read = true;
  touch();
  return ok();
}

export async function markAllRead(): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  db.notifications.filter((n) => n.userId === user.id).forEach((n) => (n.read = true));
  touch();
  return ok();
}

/* ---- profile ---- */

export async function updateProfile(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);

  const bio = cleanText(fd.get("bio"), LIMITS.bio);
  const avatar = String(fd.get("avatar") ?? "").trim();

  if (avatar) {
    const check = validateAvatar(avatar);
    if (!check.ok) return fail(check.error);
    user.avatar = check.url;
  }

  user.bio = bio;
  user.skills = cleanList(fd.get("skills"));
  user.interests = cleanList(fd.get("interests"));
  touch();
  return ok();
}

export async function updateAvatar(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const raw = fd.get("avatar");

  // An empty value (with clear=1) removes the uploaded photo and restores initials.
  if (String(raw ?? "").trim() === "") {
    if (String(fd.get("clear") ?? "") === "1") {
      delete user.avatar;
      touch();
      return ok();
    }
    return fail("Choose a photo first.");
  }

  const check = validateAvatar(raw);
  if (!check.ok) return fail(check.error);
  user.avatar = check.url;
  touch();
  return ok();
}

/* ---- voice profile (used to read DMs aloud) ---- */

/** Current student's voice signature, for hydrating the Settings card. */
export async function myVoiceProfile(): Promise<VoiceProfile> {
  const db = getDb();
  const user = await me(db);
  const stored = user.voiceProfile;
  // Fall back to the deterministic signature only when nothing was saved.
  const params = stored ?? voiceParamsFor(user);
  return {
    active: Boolean(stored?.active),
    pitch: params.pitch,
    rate: params.rate,
    updatedAt: stored?.updatedAt ?? 0,
  };
}

/**
 * Turns an existing voice profile on or off. The recorded signature is kept, so
 * students can switch back without recording another sample.
 */
export async function setVoiceProfileActive(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  if (!user.voiceProfile) return fail("Create a voice profile first.");
  const enabled = String(fd.get("active") ?? "") === "1";
  user.voiceProfile.active = enabled;
  user.voiceProfile.updatedAt = Date.now();
  touch();
  return ok();
}

export async function saveVoiceProfile(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const pitch = Number(fd.get("pitch"));
  const rate = Number(fd.get("rate"));

  if (!Number.isFinite(pitch) || pitch < 0.5 || pitch > 2) {
    return fail("Voice pitch must be between 0.5 and 2.");
  }
  if (!Number.isFinite(rate) || rate < 0.5 || rate > 2) {
    return fail("Voice speed must be between 0.5 and 2.");
  }

  user.voiceProfile = {
    active: true,
    pitch: Math.round(pitch * 100) / 100,
    rate: Math.round(rate * 100) / 100,
    updatedAt: Date.now(),
  };
  touch();
  return ok();
}

export async function removeVoiceProfile(): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  delete user.voiceProfile;
  touch();
  return ok();
}

/* ---- threads ---- */

export async function createThread(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const orgId = String(fd.get("orgId") ?? "");
  const title = cleanText(fd.get("title"), LIMITS.title);
  const content = cleanText(fd.get("content"), LIMITS.post);
  const visibility = String(fd.get("visibility") ?? "members");
  const postPolicy = String(fd.get("postPolicy") ?? "members");

  if (!getOrg(db, orgId)) return fail("That organisation no longer exists.");
  if (!isLeaderOf(db, user.id, orgId)) return fail("Only organisation leaders can start threads.");
  if (!title || !content) return fail("Add a title and a first message.");
  if (visibility !== "members" && visibility !== "public") return fail("Choose a valid visibility.");
  if (postPolicy !== "adminOnly" && postPolicy !== "members") return fail("Choose a valid posting policy.");

  db.threads.push({
    id: nid("th"),
    orgId,
    title,
    content,
    authorId: user.id,
    visibility,
    postPolicy,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function createThreadComment(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const threadId = String(fd.get("threadId") ?? "");
  const content = cleanText(fd.get("content"), LIMITS.comment);
  const thread = getThread(db, threadId);
  if (!thread) return fail("That thread no longer exists.");
  if (!content) return fail("Write a reply first.");

  const isLeader = isLeaderOf(db, user.id, thread.orgId);
  const isMember = activeMembership(db, thread.orgId, user.id) === "member";
  if (!canPostInThread(thread, { isLeader, isMember })) {
    return fail(
      thread.postPolicy === "adminOnly"
        ? "Only leaders can post in this thread."
        : "Join this organisation to reply.",
    );
  }

  db.threadComments.push({ id: nid("c"), threadId, userId: user.id, content, createdAt: Date.now() });
  touch();
  return ok();
}

export async function deleteThread(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("threadId") ?? "");
  const thread = db.threads.find((t) => t.id === id);
  if (!thread) return fail("That thread no longer exists.");
  if (!isLeaderOf(db, user.id, thread.orgId)) return fail("Only organisation leaders can delete threads.");

  db.threads = db.threads.filter((t) => t.id !== id);
  db.threadComments = db.threadComments.filter((c) => c.threadId !== id);
  touch();
  return ok();
}

export async function deleteThreadComment(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("commentId") ?? "");
  const comment = db.threadComments.find((c) => c.id === id);
  if (!comment) return fail("That reply no longer exists.");

  const thread = db.threads.find((t) => t.id === comment.threadId);
  if (!thread) return fail("That thread no longer exists.");
  if (comment.userId !== user.id && !isLeaderOf(db, user.id, thread.orgId)) {
    return fail("You can't delete this reply.");
  }

  db.threadComments = db.threadComments.filter((c) => c.id !== id);
  touch();
  return ok();
}

/* ---- council tasks ---- */

export async function advanceTask(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("taskId") ?? "");
  const task = db.tasks.find((t) => t.id === id);
  if (!task) return fail("That task no longer exists.");
  if (!isCouncilLevel(db, user.id)) return fail("Only council members can update tasks.");

  task.status = task.status === "todo" ? "doing" : task.status === "doing" ? "done" : "todo";
  touch();
  return ok();
}

/* ---- social: follow / block / dm ---- */

export async function followUser(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const targetId = String(fd.get("targetId") ?? "");
  if (!targetId || targetId === user.id) return fail("You can't follow yourself.");
  if (!getUser(db, targetId)) return fail("That student no longer exists.");
  if (!db.follows) db.follows = [];

  const exists = db.follows.find((f) => f.followerId === user.id && f.followingId === targetId);
  if (exists) return ok();
  db.follows.push({ followerId: user.id, followingId: targetId, createdAt: Date.now() });
  touch();
  return ok();
}

export async function unfollowUser(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const targetId = String(fd.get("targetId") ?? "");
  if (!db.follows) return ok();
  db.follows = db.follows.filter((f) => !(f.followerId === user.id && f.followingId === targetId));
  touch();
  return ok();
}

export async function blockUser(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const targetId = String(fd.get("targetId") ?? "");
  if (!targetId || targetId === user.id) return fail("You can't block yourself.");
  if (!getUser(db, targetId)) return fail("That student no longer exists.");
  if (!db.blocked) db.blocked = [];

  const exists = db.blocked.find((b) => b.blockerId === user.id && b.blockedId === targetId);
  if (!exists) {
    db.blocked.push({ blockerId: user.id, blockedId: targetId, createdAt: Date.now() });
    touch();
  }
  return ok();
}

export async function unblockUser(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const targetId = String(fd.get("targetId") ?? "");
  if (!db.blocked) return ok();
  db.blocked = db.blocked.filter((b) => !(b.blockerId === user.id && b.blockedId === targetId));
  touch();
  return ok();
}

export async function sendMessage(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const recipientId = String(fd.get("recipientId") ?? "");
  const content = cleanText(fd.get("content"), LIMITS.message);

  if (!recipientId || recipientId === user.id) return fail("Choose someone to message.");
  if (!getUser(db, recipientId)) return fail("That student no longer exists.");
  if (isBlockedBy(db.blocked, recipientId, user.id)) {
    return fail("This user isn't accepting messages from you.");
  }
  if (isBlockedBy(db.blocked, user.id, recipientId)) {
    return fail("You blocked this user. Unblock them before messaging.");
  }

  let attachment = String(fd.get("attachment") ?? "").trim();
  let attachmentType = String(fd.get("attachmentType") ?? "");
  let attachmentName: string | undefined;
  let attachmentSize: number | undefined;
  let attachmentMime: string | undefined;

  const uploaded = fd.get("attachmentFile");
  if (uploaded instanceof File && uploaded.size > 0) {
    const read = await readUpload(uploaded, MAX_MESSAGE_UPLOAD);
    if (!read.ok) return fail(read.error);
    attachment = read.dataUrl;
    attachmentType = read.kind;
    attachmentName = read.name;
    attachmentSize = read.size;
    attachmentMime = read.mime;
  } else if (attachment) {
    if (
      !VOICE_DATA_URL.test(attachment) &&
      !IMAGE_DATA_URL.test(attachment) &&
      !PDF_DATA_URL.test(attachment)
    ) {
      return fail("That attachment type isn't allowed.");
    }
    attachmentMime = dataUrlMime(attachment);
    attachmentSize = dataUrlSize(attachment);
    if (attachmentSize > MAX_MESSAGE_UPLOAD) {
      return fail(`Attachments are limited to ${formatBytes(MAX_MESSAGE_UPLOAD)}.`);
    }
    attachmentType = VOICE_DATA_URL.test(attachment)
      ? "voice"
      : IMAGE_DATA_URL.test(attachment)
        ? "image"
        : "file";
    if (!attachmentName) {
      attachmentName = attachmentType === "voice" ? "Voice message" : "Shared file";
    }
  }

  if (attachmentType !== "image" && attachmentType !== "file" && attachmentType !== "voice") {
    attachmentType = "";
  }
  if (!attachment) attachmentType = "";
  if (!content && !attachment) return fail("Type a message or attach something.");

  if (!db.conversations) db.conversations = [];
  if (!db.messages) db.messages = [];

  let conversation = db.conversations.find(
    (c) => c.participantIds.includes(user.id) && c.participantIds.includes(recipientId),
  );
  if (!conversation) {
    conversation = {
      id: nid("conv"),
      participantIds: [user.id, recipientId],
      lastMessageAt: Date.now(),
      createdAt: Date.now(),
    };
    db.conversations.push(conversation);
  }

  db.messages.push({
    id: nid("msg"),
    conversationId: conversation.id,
    senderId: user.id,
    content,
    attachment: attachment || undefined,
    attachmentType: attachment ? (attachmentType as "image" | "file" | "voice") : undefined,
    attachmentName,
    attachmentSize,
    attachmentMime,
    read: false,
    createdAt: Date.now(),
  });
  conversation.lastMessageAt = Date.now();
  touch();
  return ok();
}

export async function reportUser(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const targetId = String(fd.get("targetId") ?? "");
  const target = getUser(db, targetId);
  if (!target) return fail("That student no longer exists.");
  if (target.id === user.id) return fail("You can't report yourself.");

  db.suggestions.unshift({
    id: nid("g"),
    userId: user.id,
    kind: "report",
    title: `User report: ${target.name}`,
    body: `Reported by ${user.name}. User id ${target.id}.`,
    status: "under_review",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function reportMessage(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const messageId = String(fd.get("messageId") ?? "");
  const message = (db.messages || []).find((m) => m.id === messageId);
  if (!message) return fail("That message no longer exists.");

  const conversation = (db.conversations || []).find((c) => c.id === message.conversationId);
  if (!conversation || !isConversationParticipant(conversation.participantIds, user.id)) {
    return fail("You can't report a message you can't see.");
  }
  if (message.senderId === user.id) return fail("You can't report your own message.");

  const sender = getUser(db, message.senderId);
  db.suggestions.unshift({
    id: nid("g"),
    userId: user.id,
    kind: "report",
    title: `Message report from ${sender?.name ?? "a student"}`,
    body: `Reported by ${user.name}. Message id ${message.id}. Excerpt: "${message.content.slice(0, 120)}"`,
    status: "under_review",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

/* ---- calendar ---- */

function parseDateInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    // Local noon keeps the event on the intended day in every timezone.
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0).getTime();
  }
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

export async function addCalendarEvent(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.bio);
  const dateStr = String(fd.get("date") ?? "");
  const rawType = String(fd.get("type") ?? "private");
  const type = rawType === "public" ? "public" : "private";
  const color = String(fd.get("color") ?? "").trim() || (type === "public" ? "#3b82f6" : "#8b5cf6");
  const date = parseDateInput(dateStr);

  if (!title) return fail("Give the date a title.");
  if (date === null) return fail("Choose a valid date.");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return fail("Choose a valid colour.");

  if (!db.calendarEvents) db.calendarEvents = [];
  db.calendarEvents.push({
    id: nid("cal"),
    userId: user.id,
    title,
    description: description || undefined,
    date,
    type,
    color,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function setCalendarEventColor(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("id") ?? "");
  const color = String(fd.get("color") ?? "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return fail("Choose a valid colour.");

  const event = (db.calendarEvents || []).find((e) => e.id === id);
  if (!event || event.userId !== user.id) return fail("That date isn't yours to recolour.");
  event.color = color;
  touch();
  return ok();
}

export async function deleteCalendarEvent(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = String(fd.get("id") ?? "");
  if (!db.calendarEvents) return fail("That date no longer exists.");

  const event = db.calendarEvents.find((e) => e.id === id);
  if (!event || event.userId !== user.id) return fail("That date isn't yours to delete.");
  db.calendarEvents = db.calendarEvents.filter((e) => e.id !== id);
  touch();
  return ok();
}

export async function addEventToCalendar(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const eventId = String(fd.get("eventId") ?? "");
  const event = getEvent(db, eventId);
  if (!event) return fail("That event no longer exists.");

  if (!db.calendarEvents) db.calendarEvents = [];
  const day = new Date(event.startsAt).toDateString();
  const exists = db.calendarEvents.find(
    (e) => e.userId === user.id && new Date(e.date).toDateString() === day && e.title === event.title,
  );
  if (exists) return fail("This event is already on your calendar.");

  db.calendarEvents.push({
    id: nid("cal"),
    userId: user.id,
    title: event.title,
    description: event.description.slice(0, LIMITS.bio),
    date: event.startsAt,
    type: "private",
    color: "#3b82f6",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function markAllMessagesRead(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const conversationId = String(fd.get("conversationId") ?? "");
  const redirectTo = safeRedirect(fd.get("redirectTo"), "/messages");

  const conversation = (db.conversations || []).find((c) => c.id === conversationId);
  if (!conversation) return fail("That conversation no longer exists.");
  if (!isConversationParticipant(conversation.participantIds, user.id)) {
    return fail("You can't access this conversation.");
  }

  db.messages.forEach((m) => {
    if (m.conversationId === conversationId && m.senderId !== user.id) m.read = true;
  });
  revalidatePath("/messages", "page");
  revalidatePath(`/messages/${conversationId}`, "page");
  touch();
  redirect(redirectTo);
}

export async function markAllConversationsRead(): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  if (!db.messages) return ok();

  const myConversations = (db.conversations || [])
    .filter((c) => c.participantIds.includes(user.id))
    .map((c) => c.id);
  db.messages.forEach((m) => {
    if (myConversations.includes(m.conversationId) && m.senderId !== user.id) m.read = true;
  });
  revalidatePath("/messages", "page");
  touch();
  redirect("/messages");
}

/* ---- SmartCanteen ---- */

export async function placeCanteenOrder(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);

  const priced = priceCart(db.canteenItems || [], fd.get("cart"));
  if (!priced.ok) return fail(priced.error);
  const { lines: items, total } = priced;

  const slot = cleanText(fd.get("pickupSlot"), 60);
  if (!(CANTEEN_PICKUP_SLOTS as readonly string[]).includes(slot)) {
    return fail("Choose a valid pickup slot.");
  }
  const note = cleanText(fd.get("note"), LIMITS.note);

  if (!db.canteenOrders) db.canteenOrders = [];
  db.canteenOrders.unshift({
    id: nid("co"),
    userId: user.id,
    items,
    total,
    pickupSlot: slot,
    note: note || undefined,
    status: "placed",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function cancelCanteenOrder(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const order = (db.canteenOrders || []).find((o) => o.id === id);
  if (!order || order.userId !== user.id) return fail("That order isn't yours to cancel.");
  if (order.status !== "placed" && order.status !== "preparing") {
    return fail("This order can no longer be cancelled.");
  }
  order.status = "cancelled";
  touch();
  return ok();
}

export async function advanceCanteenOrder(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  if (!isCouncilLevel(db, user.id)) return fail("Only canteen prefects can update order status.");
  const id = cleanText(fd.get("id"), 60);
  const order = (db.canteenOrders || []).find((o) => o.id === id);
  if (!order) return fail("That order no longer exists.");
  const next: Record<string, "preparing" | "ready" | "collected"> = {
    placed: "preparing",
    preparing: "ready",
    ready: "collected",
  };
  const target = next[order.status];
  if (!target) return fail("This order is already finished.");
  order.status = target;
  if (target === "ready") {
    pushNotif(
      db,
      order.userId,
      "canteen",
      "Order ready for pickup",
      "Your SmartCanteen order is ready.",
      "/canteen",
    );
  }
  touch();
  return ok();
}

/* ---- FeedbackHub ---- */

const FEEDBACK_CATEGORIES = ["canteen", "facilities", "academics", "transport", "safety", "other"] as const;

export async function createFeedback(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const body = cleanText(fd.get("body"), LIMITS.feedbackBody);
  const categoryIn = cleanText(fd.get("category"), 30);
  const category = (FEEDBACK_CATEGORIES as readonly string[]).includes(categoryIn)
    ? (categoryIn as (typeof FEEDBACK_CATEGORIES)[number])
    : "other";
  if (!title) return fail("Give your feedback a short title.");
  if (body.length < 10) return fail("Add a little more detail so the team can act on it.");
  const anonymous = String(fd.get("anonymous") ?? "") === "on";

  if (!db.feedback) db.feedback = [];
  db.feedback.unshift({
    id: nid("fb"),
    userId: user.id,
    category,
    title,
    body,
    anonymous,
    status: "open",
    upvotes: [],
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function upvoteFeedback(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const item = (db.feedback || []).find((f) => f.id === id);
  if (!item) return fail("That feedback no longer exists.");
  if (item.status === "resolved") return fail("This feedback has already been resolved.");
  item.upvotes = item.upvotes || [];
  if (item.upvotes.includes(user.id)) {
    item.upvotes = item.upvotes.filter((uid) => uid !== user.id);
  } else {
    item.upvotes.push(user.id);
  }
  touch();
  return ok();
}

export async function reviewFeedback(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  if (!isCouncilLevel(db, user.id)) return fail("Only the student council can update feedback.");
  const id = cleanText(fd.get("id"), 60);
  const item = (db.feedback || []).find((f) => f.id === id);
  if (!item) return fail("That feedback no longer exists.");
  const statusIn = cleanText(fd.get("status"), 20);
  const status = (["open", "reviewing", "resolved"] as readonly string[]).includes(statusIn)
    ? (statusIn as "open" | "reviewing" | "resolved")
    : null;
  if (!status) return fail("Choose a valid status.");
  const response = cleanText(fd.get("response"), LIMITS.response);
  item.status = status;
  item.response = response || item.response;
  item.reviewedBy = user.id;
  item.reviewedAt = Date.now();
  if (status === "resolved" && item.userId) {
    pushNotif(db, item.userId, "feedback", "Your feedback was resolved", item.title, "/feedback");
  }
  touch();
  return ok();
}

export async function deleteFeedback(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const item = (db.feedback || []).find((f) => f.id === id);
  if (!item || item.userId !== user.id) return fail("That feedback isn't yours to delete.");
  if (item.status !== "open") return fail("Feedback under review can't be deleted.");
  db.feedback = (db.feedback || []).filter((f) => f.id !== id);
  touch();
  return ok();
}

/* ---- VolunteerHub ---- */

export async function createVolunteerOpportunity(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.serviceDescription);
  const location = cleanText(fd.get("location"), LIMITS.location);
  const date = parseDateInput(String(fd.get("date") ?? ""));
  const hours = Math.floor(Number(fd.get("hours")));
  const slots = Math.floor(Number(fd.get("slots")));
  const orgIn = cleanText(fd.get("orgId"), 60);
  const orgId = orgIn && isLeaderOf(db, user.id, orgIn) ? orgIn : undefined;

  if (!title) return fail("Give the opportunity a title.");
  if (description.length < 10) return fail("Describe what volunteers will be doing.");
  if (!location) return fail("Add a meeting location.");
  if (date === null || date < Date.now() - 86_400_000) return fail("Choose a future date.");
  if (!Number.isFinite(hours) || hours < 1 || hours > 12) return fail("Hours must be between 1 and 12.");
  if (!Number.isFinite(slots) || slots < 1 || slots > 200) return fail("Slots must be between 1 and 200.");

  if (!db.volunteerOpportunities) db.volunteerOpportunities = [];
  db.volunteerOpportunities.unshift({
    id: nid("vo"),
    title,
    orgId,
    description,
    location,
    date,
    hours,
    slots,
    createdBy: user.id,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function joinVolunteer(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const opp = (db.volunteerOpportunities || []).find((o) => o.id === id);
  if (!opp) return fail("That opportunity no longer exists.");
  if (opp.date < Date.now()) return fail("This opportunity has already taken place.");
  if (!db.volunteerSignups) db.volunteerSignups = [];

  const existing = db.volunteerSignups.find((s) => s.opportunityId === id && s.userId === user.id);
  const confirmed = db.volunteerSignups.filter((s) => s.opportunityId === id && s.status === "confirmed");
  const outcome = volunteerOutcome({ slots: opp.slots }, confirmed);

  if (existing) {
    if (existing.status === "confirmed") return fail("You're already signed up.");
    if (existing.status === "waitlisted" && outcome === "waitlisted") {
      return fail("You're already on the waitlist for this shift.");
    }
    if (existing.status === "withdrawn") existing.createdAt = Date.now(); // fresh sign-up
    existing.status = outcome;
  } else {
    db.volunteerSignups.push({
      id: nid("vs"),
      opportunityId: id,
      userId: user.id,
      status: outcome,
      createdAt: Date.now(),
    });
  }

  if (outcome === "waitlisted") {
    const queue = waitlistEntries(
      db.volunteerSignups.filter((s) => s.opportunityId === id),
      (s) => s.createdAt,
    );
    const position = queue.findIndex((s) => s.userId === user.id) + 1;
    pushNotif(
      db,
      user.id,
      "registration",
      `Added to the waitlist for ${opp.title}`,
      `You're #${position} in line. The shift is full — if someone withdraws, you're confirmed automatically.`,
      "/volunteer",
    );
  }
  touch();
  return ok();
}

export async function withdrawVolunteer(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const opp = (db.volunteerOpportunities || []).find((o) => o.id === id);
  if (!opp) return fail("That opportunity no longer exists.");
  if (opp.date < Date.now()) return fail("Past volunteer shifts can't be withdrawn.");
  const signup = (db.volunteerSignups || []).find(
    (s) =>
      s.opportunityId === id &&
      s.userId === user.id &&
      (s.status === "confirmed" || s.status === "waitlisted"),
  );
  if (!signup) return fail("You aren't signed up for this opportunity.");

  const freedSlot = signup.status === "confirmed";
  signup.status = "withdrawn";
  if (freedSlot) promoteNextVolunteerWaitlisted(db, opp);
  touch();
  return ok();
}

export async function deleteVolunteerOpportunity(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const opp = (db.volunteerOpportunities || []).find((o) => o.id === id);
  if (!opp) return fail("That opportunity no longer exists.");
  if (opp.createdBy !== user.id && !isCouncilLevel(db, user.id)) {
    return fail("Only the organiser or the council can remove this opportunity.");
  }
  db.volunteerOpportunities = (db.volunteerOpportunities || []).filter((o) => o.id !== id);
  db.volunteerSignups = (db.volunteerSignups || []).filter((s) => s.opportunityId !== id);
  touch();
  return ok();
}

/* ---- Lost & Found ---- */

async function servicePhoto(
  fd: FormData,
): Promise<{ ok: true; url?: string } | { ok: false; error: string }> {
  const file = fd.get("photo");
  if (file instanceof File && file.size > 0) {
    const upload = await readUpload(file, MAX_SERVICE_IMAGE);
    if (!upload.ok) return upload;
    if (upload.kind !== "image") return { ok: false, error: "Please upload an image file." };
    return { ok: true, url: upload.dataUrl };
  }
  const link = validateServicePhoto(fd.get("photoUrl"));
  if (!link.ok) return link;
  return { ok: true, url: link.url || undefined };
}

export async function createLostFound(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const kind = String(fd.get("kind") ?? "lost") === "found" ? "found" : "lost";
  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.serviceDescription);
  const location = cleanText(fd.get("location"), LIMITS.location);
  const date = parseDateInput(String(fd.get("date") ?? ""));
  if (!title) return fail("Give the item a short title.");
  if (description.length < 5) return fail("Add a description so the owner can recognise it.");
  if (!location) return fail("Add where it was lost or found.");
  if (date === null) return fail("Choose a valid date.");

  const photo = await servicePhoto(fd);
  if (!photo.ok) return photo;

  if (!db.lostFound) db.lostFound = [];
  db.lostFound.unshift({
    id: nid("lf"),
    userId: user.id,
    kind,
    title,
    description,
    location,
    date,
    photo: photo.url,
    status: "open",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function resolveLostFound(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const item = (db.lostFound || []).find((i) => i.id === id);
  if (!item) return fail("That listing no longer exists.");
  if (item.userId !== user.id && !isCouncilLevel(db, user.id)) {
    return fail("Only the person who posted it can mark it resolved.");
  }
  item.status = item.status === "open" ? "resolved" : "open";
  touch();
  return ok();
}

export async function deleteLostFound(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const item = (db.lostFound || []).find((i) => i.id === id);
  if (!item || item.userId !== user.id) return fail("That listing isn't yours to delete.");
  db.lostFound = (db.lostFound || []).filter((i) => i.id !== id);
  touch();
  return ok();
}

/* ---- Books & Textbooks (Knowledge Exchange physical listings) ---- */

const BOOK_CONDITIONS = ["new", "good", "fair", "worn"] as const;
const BOOK_KINDS = ["lend", "donate", "exchange"] as const;

export async function createBookListing(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const title = cleanText(fd.get("title"), LIMITS.title);
  const author = cleanText(fd.get("author"), 100);
  const subject = cleanText(fd.get("subject"), 60);
  const gradeIn = cleanText(fd.get("grade"), 30);
  const grade = (GRADE_LEVELS as readonly string[]).includes(gradeIn) ? gradeIn : "";
  if (gradeIn && !grade) return fail("Choose a valid grade for the book.");
  const conditionIn = cleanText(fd.get("condition"), 20);
  const kindIn = cleanText(fd.get("kind"), 20);
  const description = cleanText(fd.get("description"), LIMITS.serviceDescription);
  const price = Math.floor(Number(fd.get("price") || 0));

  if (!title) return fail("Add the book title.");
  if (!author) return fail("Add the author.");
  if (!subject) return fail("Add the subject.");
  if (!(BOOK_CONDITIONS as readonly string[]).includes(conditionIn)) return fail("Choose a condition.");
  if (!(BOOK_KINDS as readonly string[]).includes(kindIn)) return fail("Choose lend, donate or exchange.");
  const kind = kindIn as (typeof BOOK_KINDS)[number];
  if (!Number.isFinite(price) || price < 0 || price > 10_000) {
    return fail("Enter a price between 0 and 10,000.");
  }
  if (kind !== "lend" && price !== 0) {
    return fail("Donated and exchanged books must have a price of 0.");
  }

  const photo = await servicePhoto(fd);
  if (!photo.ok) return photo;

  if (!db.bookListings) db.bookListings = [];
  db.bookListings.unshift({
    id: nid("bl"),
    userId: user.id,
    title,
    author,
    subject,
    grade: grade || undefined,
    condition: conditionIn as (typeof BOOK_CONDITIONS)[number],
    price: kind === "lend" ? price : 0,
    kind,
    description: description || undefined,
    photo: photo.url,
    status: "available",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

/** Book form wrapper: returns to the books tab after a successful listing. */
export async function createBookListingAndGo(fd: FormData): Promise<ActionResult> {
  const result = await createBookListing(fd);
  if (result.ok) redirect("/knowledge?tab=books");
  return result;
}

export async function toggleBookStatus(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const book = (db.bookListings || []).find((b) => b.id === id);
  if (!book || book.userId !== user.id) return fail("That listing isn't yours to update.");
  book.status = book.status === "available" ? "sold" : "available";
  touch();
  return ok();
}

export async function deleteBookListing(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const book = (db.bookListings || []).find((b) => b.id === id);
  if (!book || book.userId !== user.id) return fail("That listing isn't yours to delete.");
  db.bookListings = (db.bookListings || []).filter((b) => b.id !== id);
  touch();
  return ok();
}

/* ---- Knowledge Exchange: Resources ---- */

const RESOURCE_UPLOAD_LIMIT = 2 * 1024 * 1024;

async function resourceFile(
  fd: FormData,
): Promise<
  { ok: true; url: string; name: string; mime: string; size: number } | { ok: false; error: string }
> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a PDF or image file to upload." };
  }
  const check = validateUploadMeta(file.size, file.type, RESOURCE_UPLOAD_LIMIT);
  if (!check.ok) return { ok: false, error: check.error };
  if (!RESOURCE_MIME.has(check.type)) {
    return { ok: false, error: "Knowledge Exchange accepts PDFs and images only." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffBinaryMime(buffer);
  if (sniffed !== check.type) {
    return { ok: false, error: "The file contents don't match its type. Choose a real PDF or image." };
  }
  return {
    ok: true,
    url: `data:${check.type};base64,${buffer.toString("base64")}`,
    name: file.name || "Resource",
    mime: check.type,
    size: file.size,
  };
}

export async function createResource(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const categoryIn = cleanText(fd.get("category"), 30);
  const category = (["study-notes", "solved-papers", "question-bank"] as readonly string[]).includes(
    categoryIn,
  )
    ? (categoryIn as ResourceCategory)
    : null;
  if (!category) return fail("Choose a resource category.");
  const title = cleanText(fd.get("title"), LIMITS.title);
  const subject = cleanText(fd.get("subject"), 60);
  const chapter = cleanText(fd.get("chapter"), 60);
  const description = cleanText(fd.get("description"), LIMITS.serviceDescription);
  const tags = cleanList(fd.get("tags"));

  const targetIn = cleanText(fd.get("targetGrade"), 30);
  const targetGrade = (GRADE_LEVELS as readonly string[]).includes(targetIn) ? targetIn : undefined;
  if (targetIn && !targetGrade) return fail("Choose a valid target grade.");

  const examTypeIn = cleanText(fd.get("examType"), 40);
  const examType = (EXAM_TYPES as readonly string[]).includes(examTypeIn) ? examTypeIn : undefined;
  const academicYear = cleanText(fd.get("academicYear"), 12);
  if (examTypeIn && !examType) return fail("Choose a valid examination type.");
  if (academicYear && !/^(19|20)\d{2}(\s*[-–]\s*\d{2,4})?$/.test(academicYear)) {
    return fail("Use an academic year like 2024 or 2024-25.");
  }
  if (category === "solved-papers") {
    if (!examType) return fail("Choose the examination type for this paper.");
    if (!academicYear) return fail("Add the academic year for this paper, e.g. 2024 or 2024-25.");
  }

  if (!title) return fail("Give the resource a title.");
  if (!subject) return fail("Add a subject.");
  if (description.length < 10) return fail("Add a short description so others know what it contains.");
  if (tags.length > 5) return fail("Add up to 5 tags.");

  const uploaded = await resourceFile(fd);
  if (!uploaded.ok) return fail(uploaded.error);

  if (!db.resources) db.resources = [];
  db.resources.unshift({
    id: nid("rs"),
    schoolId: user.schoolId,
    userId: user.id,
    category,
    title,
    subject,
    grade: user.grade,
    targetGrade,
    chapter: chapter || undefined,
    examType: category === "solved-papers" ? examType : undefined,
    academicYear: category === "solved-papers" ? academicYear : undefined,
    description,
    fileUrl: uploaded.url,
    fileName: uploaded.name,
    fileMime: uploaded.mime,
    fileSize: uploaded.size,
    tags,
    downloads: 0,
    helpfulBy: [],
    reported: false,
    status: "active",
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

/** Upload page wrapper: keeps the action pure but lands the student on their contributions. */
export async function createResourceAndGo(fd: FormData): Promise<ActionResult> {
  const result = await createResource(fd);
  if (result.ok) redirect("/knowledge/my?created=1");
  return result;
}

export async function deleteResource(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const resource = (db.resources || []).find((r) => r.id === id);
  if (!resource) return fail("That resource no longer exists.");
  const isOwner = resource.userId === user.id;
  const canModerate = isCouncilLevel(db, user.id) || isPrincipal(db, user.id);
  if (!isOwner && !canModerate) return fail("You can't remove this resource.");
  db.resources = (db.resources || []).filter((r) => r.id !== id);
  db.resourceDownloads = (db.resourceDownloads || []).filter((d) => d.resourceId !== id);
  db.resourceBookmarks = (db.resourceBookmarks || []).filter((b) => b.resourceId !== id);
  db.resourceReports = (db.resourceReports || []).filter((r) => r.resourceId !== id);
  touch();
  return ok();
}

export async function downloadResource(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const resource = (db.resources || []).find((r) => r.id === id && r.status === "active");
  if (!resource) return fail("That resource isn't available.");
  if (!db.resourceDownloads) db.resourceDownloads = [];
  const already = db.resourceDownloads.some((d) => d.resourceId === id && d.userId === user.id);
  if (!already) {
    db.resourceDownloads.push({ id: nid("rd"), resourceId: id, userId: user.id, createdAt: Date.now() });
    resource.downloads = (resource.downloads ?? 0) + 1;
  }
  touch();
  return ok();
}

export async function toggleBookmarkResource(fd: FormData): Promise<void> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const resource = (db.resources || []).find((r) => r.id === id && r.status === "active");
  if (!resource) return;
  if (!db.resourceBookmarks) db.resourceBookmarks = [];
  const existing = db.resourceBookmarks.findIndex((b) => b.resourceId === id && b.userId === user.id);
  if (existing >= 0) {
    db.resourceBookmarks.splice(existing, 1);
  } else {
    db.resourceBookmarks.push({ id: nid("rb"), resourceId: id, userId: user.id, createdAt: Date.now() });
  }
  touch();
}

export async function toggleHelpfulResource(fd: FormData): Promise<void> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const resource = (db.resources || []).find((r) => r.id === id && r.status === "active");
  if (!resource) return;
  resource.helpfulBy = resource.helpfulBy || [];
  if (resource.helpfulBy.includes(user.id)) {
    resource.helpfulBy = resource.helpfulBy.filter((uid) => uid !== user.id);
  } else {
    resource.helpfulBy.push(user.id);
  }
  touch();
}

export async function createResourceRequest(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const subject = cleanText(fd.get("subject"), 60);
  const gradeIn = cleanText(fd.get("grade"), 30);
  const grade = (GRADE_LEVELS as readonly string[]).includes(gradeIn) ? gradeIn : user.grade;
  const title = cleanText(fd.get("title"), LIMITS.title);
  const description = cleanText(fd.get("description"), LIMITS.serviceDescription);
  if (!title) return fail("Give your request a title.");
  if (!subject) return fail("Add a subject.");
  if (description.length < 10) return fail("Describe the resource you need.");
  if (!db.resourceRequests) db.resourceRequests = [];
  db.resourceRequests.unshift({
    id: nid("rr"),
    schoolId: user.schoolId,
    userId: user.id,
    subject,
    grade,
    title,
    description,
    fulfilled: false,
    createdAt: Date.now(),
  });
  touch();
  return ok();
}

export async function fulfillResourceRequest(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const id = cleanText(fd.get("id"), 60);
  const request = (db.resourceRequests || []).find((r) => r.id === id);
  if (!request) return fail("That request no longer exists.");
  if (request.schoolId !== user.schoolId) return fail("That request is from another school.");
  if (request.userId === user.id) return fail("You can't fulfil your own request.");
  if (request.fulfilled) return fail("This request has already been fulfilled.");
  request.fulfilled = true;
  request.fulfilledBy = user.id;
  pushNotif(
    db,
    request.userId,
    "knowledge",
    "Your resource request was fulfilled",
    `${user.name} shared something for “${request.title}”.`,
    "/knowledge",
  );
  touch();
  return ok();
}

/** Void wrapper so "I shared this" works without client hydration. */
export async function fulfillResourceRequestForm(fd: FormData): Promise<void> {
  await fulfillResourceRequest(fd);
}

export async function reportResource(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  const resourceId = cleanText(fd.get("resourceId"), 60);
  const reasonIn = cleanText(fd.get("reason"), 30);
  const reason = (
    ["incorrect", "inappropriate", "copyright", "leaked-exam", "personal-info", "spam"] as readonly string[]
  ).includes(reasonIn)
    ? (reasonIn as ReportReason)
    : null;
  const detail = cleanText(fd.get("detail"), 500);
  if (!reason) return fail("Choose a reason for the report.");
  const resource = (db.resources || []).find((r) => r.id === resourceId && r.status === "active");
  if (!resource) return fail("That resource no longer exists.");
  if (resource.userId === user.id) return fail("You can't report your own resource.");
  if (resource.schoolId !== user.schoolId) return fail("That resource is from another school.");
  if (!db.resourceReports) db.resourceReports = [];
  const already = db.resourceReports.some((r) => r.resourceId === resourceId && r.reporterId === user.id);
  if (already) return fail("You have already reported this resource.");
  db.resourceReports.push({
    id: nid("rp"),
    resourceId,
    reporterId: user.id,
    reason,
    detail: detail || undefined,
    status: "open",
    createdAt: Date.now(),
  });
  resource.reported = true;
  touch();
  return ok();
}

/** Void wrapper so the report form can use progressive enhancement. */
export async function reportResourceForm(fd: FormData): Promise<void> {
  await reportResource(fd);
}

/** Void wrapper so moderation actions work without client hydration. */
export async function resolveResourceReportForm(fd: FormData): Promise<void> {
  await resolveResourceReport(fd);
}

export async function resolveResourceReport(fd: FormData): Promise<ActionResult> {
  const db = getDb();
  const user = await me(db);
  if (!isCouncilLevel(db, user.id) && !isPrincipal(db, user.id)) {
    return fail("Only the student council can review reports.");
  }
  const id = cleanText(fd.get("id"), 60);
  const statusIn = cleanText(fd.get("status"), 20);
  const status = (["open", "reviewed", "resolved"] as readonly string[]).includes(statusIn)
    ? (statusIn as "open" | "reviewed" | "resolved")
    : null;
  if (!status) return fail("Choose a valid status.");
  const report = (db.resourceReports || []).find((r) => r.id === id);
  if (!report) return fail("That report no longer exists.");
  report.status = status;
  if (status === "resolved") {
    const resource = (db.resources || []).find((r) => r.id === report.resourceId);
    if (resource) resource.status = "removed";
  }
  touch();
  return ok();
}
