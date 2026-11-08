import { getOrg, getUser } from "./db";
import { colorFor, initials } from "./format";
import type { DB, OrgCategory, Post, SchoolUser } from "./types";

export const CAT_LABEL: Record<OrgCategory, string> = {
  sports: "Sports",
  tech: "Tech",
  academic: "Academic",
  arts: "Arts",
  action_group: "Action Group",
  culture: "Culture",
};

export const EVENT_CATEGORIES = [
  "Sports",
  "Cultural",
  "Academic",
  "Technology",
  "Competition",
  "Workshop",
  "Volunteering",
  "Celebration",
  "Meeting",
];

export const KIND_LABEL: Record<string, string> = {
  general: "General",
  announcement: "Announcement",
  event: "Event",
  opportunity: "Opportunity",
  achievement: "Achievement",
};

export type AuthorVM = {
  type: "user" | "org";
  name: string;
  sub: string;
  verified: boolean;
  official?: boolean;
  emoji?: string;
  avatar?: string;
  color: string;
  initials: string;
  id: string;
  slug?: string;
};

export function authorOf(db: DB, post: Post): AuthorVM {
  if (post.authorOrgId) {
    const org = getOrg(db, post.authorOrgId);
    return {
      type: "org",
      id: org?.slug ?? "",
      slug: org?.slug,
      name: org?.name ?? "Unknown organisation",
      sub: org ? CAT_LABEL[org.category] + (org.verified ? " · Official" : "") : "",
      verified: org?.verified ?? false,
      emoji: org?.emoji,
      color: colorFor(org?.name ?? "?"),
      initials: initials(org?.name ?? "?"),
    };
  }
  const user: SchoolUser | undefined = getUser(db, post.authorUserId ?? "");
  return {
    type: "user",
    id: user?.id ?? "",
    slug: user?.id,
    name: user?.name ?? "Unknown student",
    sub: user?.grade ?? "",
    verified: false,
    avatar: user?.avatar,
    color: colorFor(user?.name ?? "?"),
    initials: initials(user?.name ?? "?"),
  };
}

export type CommentVM = {
  id: string;
  userId: string;
  content: string;
  createdAt: number;
  name: string;
  color: string;
  initials: string;
  avatar?: string;
};

export function commentsFor(db: DB, postId: string): CommentVM[] {
  return db.comments
    .filter((c) => c.postId === postId)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((c) => {
      const u = getUser(db, c.userId);
      return {
        id: c.id,
        userId: c.userId,
        content: c.content,
        createdAt: c.createdAt,
        name: u?.name ?? "Student",
        color: colorFor(u?.name ?? "?"),
        initials: initials(u?.name ?? "?"),
        avatar: u?.avatar,
      };
    });
}

export type PostVM = {
  post: Post;
  author: AuthorVM;
  likes: number;
  comments: CommentVM[];
  liked: boolean;
  saved: boolean;
  canDelete: boolean;
  eventTitle?: string;
};

export function postView(
  db: DB,
  meId: string,
  post: Post,
  isLeaderFn: (db: DB, uid: string, orgId?: string) => boolean,
): PostVM {
  const event = post.eventId ? db.events.find((e) => e.id === post.eventId) : undefined;
  return {
    post,
    author: authorOf(db, post),
    likes: db.likes.filter((l) => l.postId === post.id).length,
    comments: commentsFor(db, post.id),
    liked: db.likes.some((l) => l.postId === post.id && l.userId === meId),
    saved: db.saved.some((s) => s.postId === post.id && s.userId === meId),
    canDelete:
      post.authorUserId === meId || (Boolean(post.authorOrgId) && isLeaderFn(db, meId, post.authorOrgId)),
    eventTitle: event?.title,
  };
}

export function positionsFilled(db: DB, teamId: string, creatorId: string): number {
  const accepted = db.teamApps.filter((a) => a.teamId === teamId && a.status === "accepted").length;
  return 1 + accepted; // creator + accepted members
}
