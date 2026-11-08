/** Every server action returns this so forms can show a real error message. */
export type ActionResult = { ok: boolean; error?: string };

export type Role =
  | "student"
  | "organisation_leader"
  | "council_member"
  | "council_president"
  | "teacher_coordinator"
  | "principal";

export type AchievementKind = "school" | "org" | "event" | "self";

export interface Achievement {
  id: string;
  userId: string;
  schoolId: string;
  kind: AchievementKind;
  title: string;
  level: "school" | "org" | "self";
  orgId?: string;
  photo?: string;
  grantedBy?: string;
  grantedAt?: number;
}

export interface VoiceProfile {
  active: boolean;
  /** Speech-synthesis pitch, 0.5 – 2. */
  pitch: number;
  /** Speech-synthesis rate, 0.5 – 2. */
  rate: number;
  updatedAt: number;
}

export interface SchoolUser {
  id: string;
  schoolId: string;
  name: string;
  email: string;
  grade: string;
  bio: string;
  skills: string[];
  interests: string[];
  achievements: Achievement[];
  avatar?: string;
  /** Voice sample created from Settings → Voice Profile. Used for DM playback. */
  voiceProfile?: VoiceProfile;
}

export interface UserRow {
  userId: string;
  role: Role;
  orgId?: string;
  eventId?: string;
}

export type OrgCategory = "sports" | "tech" | "academic" | "arts" | "action_group" | "culture";

export interface Organisation {
  id: string;
  schoolId: string;
  name: string;
  slug: string;
  category: OrgCategory;
  description: string;
  objectives: string[];
  facultyCoordinatorId: string;
  leaderTitle?: string;
  baseMembers: number;
  /** Optional roster cap. When reached, new join requests go to the waitlist. */
  memberCapacity?: number;
  verified: boolean;
  recruiting: boolean;
  emoji: string;
  cover: string;
  createdAt: number;
}

export interface Membership {
  id: string;
  orgId: string;
  userId: string;
  status: "pending" | "approved" | "rejected" | "waitlisted" | "left";
  requestedAt: number;
  decidedAt?: number;
  decidedBy?: string;
}

export interface CampusEvent {
  id: string;
  schoolId: string;
  orgId?: string;
  title: string;
  description: string;
  category: string;
  cover: string;
  venue: string;
  startsAt: number;
  endsAt: number;
  regDeadline: number;
  capacity: number;
  eligibility: string;
  approvalRequired: boolean;
  status: "open" | "closed" | "completed" | "cancelled";
  createdBy: string;
  /** Per-event secret used to build check-in QR codes. Lazily generated for existing events. */
  checkInToken?: string;
}

export type RegistrationStatus = "pending" | "approved" | "rejected" | "waitlisted" | "cancelled";

export interface Registration {
  id: string;
  eventId: string;
  userId: string;
  status: RegistrationStatus;
  createdAt: number;
  decidedAt?: number;
  /** Timestamp when the attendee checked in, or undefined if not checked in. */
  checkedInAt?: number;
}

export type PostKind = "general" | "announcement" | "event" | "opportunity" | "achievement";

export interface Post {
  id: string;
  schoolId: string;
  authorUserId?: string;
  authorOrgId?: string;
  kind: PostKind;
  official?: boolean;
  pinned?: boolean;
  content: string;
  attachment?: string; // data URL or external URL
  attachmentType?: "image" | "file" | "link";
  attachmentName?: string;
  attachmentSize?: number;
  attachmentMime?: string;
  linkTitle?: string; // for link previews
  linkDescription?: string;
  eventId?: string;
  createdAt: number;
  reported?: boolean;
}

export interface CommentRow {
  id: string;
  postId: string;
  userId: string;
  content: string;
  createdAt: number;
}

export interface Like {
  postId: string;
  userId: string;
}

export interface Saved {
  postId: string;
  userId: string;
}

export interface Team {
  id: string;
  schoolId: string;
  creatorId: string;
  eventId?: string;
  title: string;
  description: string;
  skills: string[];
  positions: number;
  status: "open" | "closed";
  cover?: string;
  createdAt: number;
}

export interface TeamApplication {
  id: string;
  teamId: string;
  userId: string;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
  appliedAt: number;
  message?: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: number;
}

export type SuggestionStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "forwarded_to_principal"
  | "rejected"
  | "implemented"
  | "resolved";

export interface Suggestion {
  id: string;
  userId: string;
  kind: "suggestion" | "report";
  title: string;
  body: string;
  status: SuggestionStatus;
  response?: string;
  reviewedBy?: string;
  reviewedAt?: number;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  dept: string;
  assigneeId: string;
  due: number;
  status: "todo" | "doing" | "done";
}

export interface Thread {
  id: string;
  orgId: string;
  title: string;
  content?: string;
  authorId: string;
  visibility: "members" | "public";
  postPolicy: "adminOnly" | "members";
  pinned?: boolean;
  createdAt: number;
}

export interface ThreadComment {
  id: string;
  threadId: string;
  userId: string;
  content: string;
  createdAt: number;
}

export interface Follow {
  followerId: string;
  followingId: string;
  createdAt: number;
}

export interface Blocked {
  blockerId: string;
  blockedId: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  lastMessageAt: number;
  createdAt: number;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  attachment?: string; // URL or base64
  attachmentType?: "image" | "file" | "voice";
  attachmentName?: string;
  attachmentSize?: number;
  attachmentMime?: string;
  read: boolean;
  createdAt: number;
}

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description?: string;
  date: number; // timestamp
  type: "private" | "public";
  color?: string;
  createdAt: number;
}

/* ---------- campus services ---------- */

export type CanteenCategory = "breakfast" | "lunch" | "snacks" | "drinks";

export interface CanteenItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: CanteenCategory;
  emoji: string;
  available: boolean;
  veg: boolean;
  photo: string;
  ingredients: string[];
  process: string;
}

export interface CanteenOrderLine {
  itemId: string;
  name: string;
  qty: number;
  price: number;
}

export type CanteenOrderStatus = "placed" | "preparing" | "ready" | "collected" | "cancelled";

export interface CanteenOrder {
  id: string;
  userId: string;
  items: CanteenOrderLine[];
  total: number;
  pickupSlot: string;
  note?: string;
  status: CanteenOrderStatus;
  createdAt: number;
}

export type FeedbackCategory = "canteen" | "facilities" | "academics" | "transport" | "safety" | "other";

export interface FeedbackItem {
  id: string;
  userId: string;
  category: FeedbackCategory;
  title: string;
  body: string;
  anonymous: boolean;
  status: "open" | "reviewing" | "resolved";
  response?: string;
  reviewedBy?: string;
  reviewedAt?: number;
  upvotes: string[];
  createdAt: number;
}

export interface VolunteerOpportunity {
  id: string;
  title: string;
  orgId?: string;
  description: string;
  location: string;
  date: number;
  hours: number;
  slots: number;
  createdBy: string;
  createdAt: number;
}

export interface VolunteerSignup {
  id: string;
  opportunityId: string;
  userId: string;
  status: "confirmed" | "waitlisted" | "withdrawn";
  createdAt: number;
}

export interface LostFoundItem {
  id: string;
  userId: string;
  kind: "lost" | "found";
  title: string;
  description: string;
  location: string;
  date: number;
  photo?: string;
  status: "open" | "resolved";
  createdAt: number;
}

export type BookCondition = "new" | "good" | "fair" | "worn";

/** Physical book listing type. "sell" listings were migrated to "lend". */
export type BookListingKind = "lend" | "donate" | "exchange";

export interface BookListing {
  id: string;
  userId: string;
  title: string;
  author: string;
  subject: string;
  grade?: string;
  condition: BookCondition;
  price: number;
  kind: BookListingKind;
  description?: string;
  photo?: string;
  status: "available" | "sold";
  createdAt: number;
}

/* ---------- Knowledge Exchange ---------- */

export type ResourceCategory = "study-notes" | "solved-papers" | "question-bank";

export const RESOURCE_CATEGORIES: ResourceCategory[] = ["study-notes", "solved-papers", "question-bank"];

export const RESOURCE_CATEGORY_LABEL: Record<ResourceCategory, string> = {
  "study-notes": "Study Notes",
  "solved-papers": "Solved Papers",
  "question-bank": "Question Bank",
};

export const RESOURCE_CATEGORY_ICON: Record<ResourceCategory, string> = {
  "study-notes": "📝",
  "solved-papers": "📄",
  "question-bank": "❓",
};

/** Shared grade scale for resources, requests and book listings. */
export const GRADE_LEVELS = ["Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12"] as const;

/** Examination types shown for solved papers and answer sheets. */
export const EXAM_TYPES = [
  "Class test",
  "Unit test",
  "Mid-term",
  "Pre-board",
  "Board exam",
  "Previous year paper",
  "Practice paper",
  "Other",
] as const;

export interface Resource {
  id: string;
  schoolId: string;
  userId: string;
  category: ResourceCategory;
  title: string;
  subject: string;
  grade: string;
  targetGrade?: string;
  /** Only used by solved papers. */
  examType?: string;
  /** Academic year, e.g. "2024" or "2024-25". Only used by solved papers. */
  academicYear?: string;
  chapter?: string;
  description: string;
  fileUrl: string;
  fileName: string;
  fileMime: string;
  fileSize: number;
  tags: string[];
  downloads: number;
  helpfulBy: string[];
  reported: boolean;
  status: "active" | "removed";
  createdAt: number;
}

export interface ResourceDownload {
  id: string;
  resourceId: string;
  userId: string;
  createdAt: number;
}

export interface ResourceBookmark {
  id: string;
  resourceId: string;
  userId: string;
  createdAt: number;
}

export interface ResourceRequest {
  id: string;
  schoolId: string;
  userId: string;
  subject: string;
  grade: string;
  title: string;
  description: string;
  fulfilled: boolean;
  fulfilledBy?: string;
  createdAt: number;
}

export type ReportReason =
  "incorrect" | "inappropriate" | "copyright" | "leaked-exam" | "personal-info" | "spam";

export const REPORT_REASONS: ReportReason[] = [
  "incorrect",
  "inappropriate",
  "copyright",
  "leaked-exam",
  "personal-info",
  "spam",
];

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  incorrect: "Incorrect content",
  inappropriate: "Inappropriate material",
  copyright: "Copyright violation",
  "leaked-exam": "Leaked examination material",
  "personal-info": "Personal information",
  spam: "Spam",
};

export interface ResourceReport {
  id: string;
  resourceId: string;
  reporterId: string;
  reason: ReportReason;
  detail?: string;
  status: "open" | "reviewed" | "resolved";
  createdAt: number;
}

export interface DB {
  school: { id: string; name: string; slug: string; motto: string };
  users: SchoolUser[];
  userRoles: UserRow[];
  orgs: Organisation[];
  memberships: Membership[];
  events: CampusEvent[];
  registrations: Registration[];
  posts: Post[];
  comments: CommentRow[];
  likes: Like[];
  saved: Saved[];
  teams: Team[];
  teamApps: TeamApplication[];
  notifications: Notification[];
  suggestions: Suggestion[];
  tasks: Task[];
  achievements: Achievement[];
  threads: Thread[];
  threadComments: ThreadComment[];
  follows: Follow[];
  blocked: Blocked[];
  conversations: Conversation[];
  messages: DirectMessage[];
  calendarEvents: CalendarEvent[];
  canteenItems: CanteenItem[];
  canteenOrders: CanteenOrder[];
  feedback: FeedbackItem[];
  volunteerOpportunities: VolunteerOpportunity[];
  volunteerSignups: VolunteerSignup[];
  lostFound: LostFoundItem[];
  bookListings: BookListing[];
  resources: Resource[];
  resourceDownloads: ResourceDownload[];
  resourceBookmarks: ResourceBookmark[];
  resourceRequests: ResourceRequest[];
  resourceReports: ResourceReport[];
}
