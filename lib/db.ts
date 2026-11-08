import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import type {
  DB,
  Achievement,
  AchievementKind,
  Membership,
  Registration,
  SchoolUser,
  Thread,
  ThreadComment,
  CampusEvent,
  Organisation,
  Role,
} from "./types";
import { buildSeed } from "./seed";

const FILE = path.join(process.cwd(), ".data", "db.json");

/**
 * Next compiles page rendering and server actions into separate module graphs,
 * so a module-local cache would leave pages reading a stale database after an
 * action. The cache lives on globalThis instead, which both graphs share.
 */
const globalForDb = globalThis as typeof globalThis & { __sorumDb?: DB };

export function getDb(): DB {
  if (globalForDb.__sorumDb) return globalForDb.__sorumDb;
  let db: DB;
  try {
    db = JSON.parse(fs.readFileSync(FILE, "utf8")) as DB;
    migrate(db);
  } catch (error) {
    // Never silently discard a database that fails to parse: keep a copy so it
    // can be inspected or recovered before the demo re-seeds itself.
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      try {
        fs.copyFileSync(FILE, `${FILE}.corrupt-${Date.now()}.json`);
      } catch {}
      console.error("[Sorum] could not read .data/db.json; re-seeding", error);
    }
    db = buildSeed();
    persist(db);
  }
  globalForDb.__sorumDb = db;
  return db;
}

/**
 * Older demo databases were written before the campus-services modules
 * existed. Fill in only the missing collections so existing users, posts and
 * messages are preserved.
 */
type ServiceKey =
  | "canteenItems"
  | "canteenOrders"
  | "feedback"
  | "volunteerOpportunities"
  | "volunteerSignups"
  | "lostFound"
  | "bookListings"
  | "resources"
  | "resourceDownloads"
  | "resourceBookmarks"
  | "resourceRequests"
  | "resourceReports";

const SERVICE_KEYS: ServiceKey[] = [
  "canteenItems",
  "canteenOrders",
  "feedback",
  "volunteerOpportunities",
  "volunteerSignups",
  "lostFound",
  "bookListings",
  "resources",
  "resourceDownloads",
  "resourceBookmarks",
  "resourceRequests",
  "resourceReports",
];

function migrate(db: DB) {
  const seeded = buildSeed();
  let changed = false;

  for (const key of SERVICE_KEYS) {
    if (!Array.isArray(db[key])) {
      (db as unknown as Record<string, unknown>)[key] = seeded[key];
      changed = true;
    }
  }

  // Menus created before the food-detail update have no photo, ingredients or
  // cooking process. Copy those from the matching seed row, keeping any prices
  // or availability the canteen may have changed.
  const seedItems = new Map(seeded.canteenItems.map((item) => [item.id, item]));
  for (const item of db.canteenItems || []) {
    const source = seedItems.get(item.id);
    if (!source) continue;
    if (!item.photo) {
      item.photo = source.photo;
      changed = true;
    }
    if (!Array.isArray(item.ingredients) || item.ingredients.length === 0) {
      item.ingredients = source.ingredients;
      changed = true;
    }
    if (!item.process) {
      item.process = source.process;
      changed = true;
    }
    if (!item.description || item.description.length < 40) {
      item.description = source.description;
      changed = true;
    }
  }

  // Older book listings used the "sell" listing type, replaced by "lend".
  for (const book of db.bookListings || []) {
    if ((book.kind as string) === "sell") {
      book.kind = "lend";
      changed = true;
    }
  }

  // Older databases predate club roster caps and rebalanced volunteer slots.
  // Copy both from the seed so the same waitlist demos work on existing data.
  const seedOrgs = new Map(seeded.orgs.map((o) => [o.id, o]));
  for (const org of db.orgs || []) {
    const source = seedOrgs.get(org.id);
    if (source?.memberCapacity && org.memberCapacity === undefined) {
      org.memberCapacity = source.memberCapacity;
      changed = true;
    }
  }
  const seedOpportunities = new Map(seeded.volunteerOpportunities.map((o) => [o.id, o]));
  for (const opportunity of db.volunteerOpportunities || []) {
    const source = seedOpportunities.get(opportunity.id);
    if (source && opportunity.slots !== source.slots) {
      opportunity.slots = source.slots;
      changed = true;
    }
  }

  // Resources created by an earlier build may be missing stats arrays and the
  // optional solved-paper metadata fields.
  for (const resource of db.resources || []) {
    if (!Array.isArray(resource.helpfulBy)) {
      resource.helpfulBy = [];
      changed = true;
    }
    if (typeof resource.downloads !== "number") {
      resource.downloads = 0;
      changed = true;
    }
  }

  if (changed) persist(db);
}

function persist(db: DB) {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    // Write to a temp file and swap it in, so an interrupted write can't leave
    // a half-written db.json behind.
    const tmp = `${FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    try {
      fs.renameSync(tmp, FILE);
    } catch {
      fs.rmSync(FILE, { force: true });
      fs.renameSync(tmp, FILE);
    }
  } catch {}
}
export function persistDb() {
  try {
    persist(getDb());
  } catch {}
}
export function updateDb(mut: (db: DB) => void) {
  const db = getDb();
  mut(db);
  globalForDb.__sorumDb = db;
  persist(db);
}

export const nid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const getUser = (db: DB, id: string): SchoolUser | undefined => db.users.find((u) => u.id === id);
export const getOrg = (db: DB, id?: string): Organisation | undefined => db.orgs.find((o) => o.id === id);
export const getOrgBySlug = (db: DB, slug: string): Organisation | undefined =>
  db.orgs.find((o) => o.slug === slug);
export const getEvent = (db: DB, id?: string): CampusEvent | undefined => db.events.find((e) => e.id === id);

/**
 * Guarantees an event has a secret check-in token. Existing/seeded events are
 * upgraded lazily the first time their check-in page (or QR link) is read.
 */
export function ensureEventCheckInToken(event: CampusEvent): string {
  if (!event.checkInToken) {
    event.checkInToken = crypto.randomUUID().slice(0, 8);
    persistDb();
  }
  return event.checkInToken;
}
export const getThread = (db: DB, id?: string): Thread | undefined => db.threads?.find((t) => t.id === id);
export const getTeam = (db: DB, id?: string) => (db.teams || []).find((t) => t.id === id);
export const getThreadComments = (db: DB, threadId: string): ThreadComment[] =>
  (db.threadComments || []).filter((c) => c.threadId === threadId).sort((a, b) => a.createdAt - b.createdAt);

export function rolesOf(db: DB, uid: string): Role[] {
  const s = new Set<Role>();
  db.userRoles.filter((r) => r.userId === uid).forEach((r) => s.add(r.role));
  return [...s];
}
export function leaderOrgIds(db: DB, uid: string): string[] {
  return db.userRoles
    .filter((r) => r.userId === uid && r.role === "organisation_leader" && r.orgId)
    .map((r) => r.orgId!);
}
export function isLeaderOf(db: DB, uid: string, orgId?: string): boolean {
  if (!orgId) return false;
  return db.userRoles.some((r) => r.userId === uid && r.role === "organisation_leader" && r.orgId === orgId);
}
export function isCouncilLevel(db: DB, uid: string): boolean {
  const roles = rolesOf(db, uid);
  return roles.includes("council_member") || roles.includes("council_president");
}
export function canAnnounce(db: DB, uid: string): boolean {
  return rolesOf(db, uid).includes("council_president") || rolesOf(db, uid).includes("principal");
}
export function isPrincipal(db: DB, uid: string): boolean {
  return rolesOf(db, uid).includes("principal");
}

export function membershipOf(db: DB, orgId: string, uid: string) {
  return db.memberships.find((m) => m.orgId === orgId && m.userId === uid);
}
export const activeMembership = (
  db: DB,
  orgId: string,
  uid: string,
): "member" | "pending" | "waitlisted" | "none" => {
  const m = membershipOf(db, orgId, uid);
  if (!m) return "none";
  if (m.status === "approved") return "member";
  if (m.status === "pending") return "pending";
  if (m.status === "waitlisted") return "waitlisted";
  return "none";
};
export function orgMemberCount(db: DB, org: Organisation): number {
  return org.baseMembers + db.memberships.filter((m) => m.orgId === org.id && m.status === "approved").length;
}
export function orgMembers(db: DB, orgId: string): SchoolUser[] {
  return db.memberships
    .filter((m) => m.orgId === orgId && m.status === "approved")
    .map((m) => getUser(db, m.userId))
    .filter((u): u is SchoolUser => Boolean(u));
}
export function orgJoinRequests(db: DB, orgId: string) {
  return db.memberships
    .filter((m) => m.orgId === orgId && m.status === "pending")
    .sort((a, b) => b.requestedAt - a.requestedAt);
}

export function upcomingEvents(db: DB): CampusEvent[] {
  return db.events
    .filter((e) => e.status === "open" && e.startsAt > Date.now())
    .sort((a, b) => a.startsAt - b.startsAt);
}
export function eventRegs(db: DB, eventId: string) {
  return db.registrations.filter((r) => r.eventId === eventId);
}
export function myRegistration(db: DB, eventId: string, uid: string) {
  return db.registrations
    .filter((r) => r.eventId === eventId && r.userId === uid)
    .find((r) => r.status === "approved" || r.status === "pending" || r.status === "waitlisted");
}
export function eventWaitlist(db: DB, eventId: string): Registration[] {
  return db.registrations
    .filter((r) => r.eventId === eventId && r.status === "waitlisted")
    .sort((a, b) => a.createdAt - b.createdAt);
}
export function orgWaitlist(db: DB, orgId: string): Membership[] {
  return db.memberships
    .filter((m) => m.orgId === orgId && m.status === "waitlisted")
    .sort((a, b) => a.requestedAt - b.requestedAt);
}
export function eventsAttended(db: DB, uid: string): CampusEvent[] {
  return db.registrations
    .filter((r) => r.userId === uid && r.status === "approved")
    .map((r) => getEvent(db, r.eventId))
    .filter((e): e is CampusEvent => Boolean(e));
}

export function sortedPosts(db: DB) {
  return [...db.posts].sort(
    (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt,
  );
}
export function unreadCount(db: DB, uid: string): number {
  return db.notifications.filter((n) => n.userId === uid && !n.read).length;
}
export function mySuggestionCount(db: DB, uid: string): number {
  return db.suggestions.filter((s) => s.userId === uid && s.kind === "suggestion").length;
}

/* ---------- achievements ---------- */
export function achievementOf(db: DB, userId: string): Achievement[] {
  return (db.achievements || []).filter((a) => a.userId === userId);
}
export function achievementCount(db: DB, userId: string): number {
  return (db.achievements || []).filter((a) => a.userId === userId).length;
}
export function achievementsForOrg(db: DB, orgId: string): Achievement[] {
  return (db.achievements || []).filter((a) => a.orgId === orgId);
}
export function grantAchievement(
  db: DB,
  userId: string,
  kind: AchievementKind,
  title: string,
  orgId?: string,
  photo?: string,
  grantedBy?: string,
) {
  const user = getUser(db, userId);
  if (!user) return;
  const level: Achievement["level"] = orgId ? "org" : kind === "self" ? "self" : "school";
  const a: Achievement = {
    id: nid("a"),
    schoolId: user.schoolId,
    userId,
    kind,
    title,
    level,
    orgId,
    photo,
    grantedBy,
    grantedAt: Date.now(),
  };
  if (!db.achievements) db.achievements = [];
  db.achievements.push(a);
  touch();
}

/* ---------- notifications ---------- */
export function pushNotif(db: DB, userId: string, type: string, title: string, body: string, link: string) {
  db.notifications.unshift({
    id: nid("n"),
    userId,
    type,
    title,
    body,
    link: link || "/home",
    read: false,
    createdAt: Date.now(),
  });
}

/* ---------- persistence + cache ---------- */
/** The single helper used by every mutation: save, then refresh server data. */
export function touch() {
  persistDb();
  try {
    revalidatePath("/", "layout");
  } catch {
    // revalidatePath is unavailable outside a request (e.g. unit tests).
  }
}
