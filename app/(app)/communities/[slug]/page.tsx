import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  GraduationCap,
  MapPin,
  MessageSquare,
  Pin,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import {
  activeMembership,
  getDb,
  getOrgBySlug,
  getUser,
  isLeaderOf,
  orgJoinRequests,
  orgMemberCount,
  orgMembers,
  orgWaitlist,
  rolesOf,
  upcomingEvents,
} from "@/lib/db";
import { CAT_LABEL, authorOf, postView } from "@/lib/view";
import { colorFor, fmtDateLine, timeAgo, initials } from "@/lib/format";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  Tabs,
  btnPrimary,
  btnOutline,
  btnDanger,
  inputCls,
  selectCls,
  cn,
} from "@/components/ui";
import { PostCard } from "@/components/post-card";
import { ActionForm } from "@/components/action-form";
import {
  createPost,
  createOrgEvent,
  createThread,
  createThreadComment,
  decideMembership,
  deleteThread,
  deleteThreadComment,
  leaveMembership,
  requestMembership,
} from "@/lib/actions";
import { canPostInThread, canSeeThread } from "@/lib/policy";
import { EVENT_CATEGORIES } from "@/lib/view";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function OrgPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { tab = "overview" } = await searchParams;
  const db = getDb();
  const me = await requireMe(db);
  const org = getOrgBySlug(db, slug);
  if (!org) notFound();

  const isLeader = isLeaderOf(db, me.user.id, org.id);
  const memState = activeMembership(db, org.id, me.user.id);
  const faculty = getUser(db, org.facultyCoordinatorId);
  const leaders = db.userRoles
    .filter((r) => r.role === "organisation_leader" && r.orgId === org.id)
    .map((r) => getUser(db, r.userId))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));
  const members = orgMembers(db, org.id);
  const requests = isLeader ? orgJoinRequests(db, org.id) : [];
  const waitlist = isLeader ? orgWaitlist(db, org.id) : [];
  const approvedCount = orgMemberCount(db, org);
  const rosterFull = org.memberCapacity !== undefined && approvedCount >= org.memberCapacity;
  const orgEvents = db.events
    .filter((e) => e.orgId === org.id)
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || a.startsAt - b.startsAt);
  const orgPosts = db.posts
    .filter((p) => p.authorOrgId === org.id)
    .map((p) => postView(db, me.user.id, p, isLeaderOf));
  const upcoming = upcomingEvents(db).filter((e) => e.orgId === org.id).length;
  const isMember = memState === "member";
  const threads = (db.threads || [])
    .filter((thread) => thread.orgId === org.id)
    .filter((thread) => canSeeThread(thread, { isLeader, isMember }))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt);

  const joinButton = (
    <>
      {memState === "member" && (
        <>
          <Badge tone="green">✓ Member</Badge>
          {!isLeader && (
            <ActionForm action={leaveMembership}>
              <input type="hidden" name="orgId" value={org.id} />
              <button className={btnDanger}>Leave club</button>
            </ActionForm>
          )}
        </>
      )}
      {memState === "pending" && <Badge tone="amber">Request pending</Badge>}
      {memState === "waitlisted" && (
        <>
          <Badge tone="amber">Waitlisted</Badge>
          <ActionForm action={leaveMembership}>
            <input type="hidden" name="orgId" value={org.id} />
            <button className={btnOutline}>Leave waitlist</button>
          </ActionForm>
        </>
      )}
      {memState === "none" && (
        <ActionForm action={requestMembership}>
          <input type="hidden" name="orgId" value={org.id} />
          <button className={btnPrimary}>{rosterFull ? "Join waitlist" : "Join organisation"}</button>
        </ActionForm>
      )}
    </>
  );

  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link
        href="/communities"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> All communities
      </Link>

      <Card className="overflow-hidden">
        {org.cover.startsWith("http") ? (
          <div className="relative h-40 lg:h-52">
            <Image
              src={org.cover}
              alt={`${org.name} cover`}
              fill
              sizes="(max-width: 1024px) 100vw, 896px"
              className="object-cover"
            />
          </div>
        ) : (
          <div className={cn("h-40 lg:h-52", org.cover)} />
        )}
        <div className="px-5 pb-5">
          <div className="-mt-8 flex items-end justify-between">
            <span className="grid h-16 w-16 place-items-center rounded-2xl border-4 border-white bg-white text-3xl shadow-md">
              {org.emoji}
            </span>
            <div className="mb-1">{joinButton}</div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-navy lg:text-2xl">{org.name}</h1>
            {org.verified && (
              <Badge tone="teal">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified
              </Badge>
            )}
            <Badge tone="blue">{CAT_LABEL[org.category]}</Badge>
            {org.recruiting && <Badge tone="amber">Recruiting now</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {approvedCount} members{org.memberCapacity !== undefined ? ` of ${org.memberCapacity}` : ""} ·{" "}
            {upcoming} upcoming events · Coordinated by{" "}
            {faculty && (
              <Link href={`/profile/${faculty.id}`} className="font-bold text-navy hover:underline">
                {faculty.name}
              </Link>
            )}
          </p>
        </div>
      </Card>

      <div className="mt-5">
        <Tabs
          base={`/communities/${org.slug}`}
          current={tab}
          tabs={[
            { key: "overview", label: "Overview" },
            { key: "feed", label: "Feed" },
            { key: "threads", label: "Threads" },
            { key: "events", label: "Events" },
            { key: "members", label: "Members" },
          ]}
        />
      </div>

      <div className="mt-5">
        {tab === "overview" && (
          <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
            <div className="flex flex-col gap-5">
              <Card className="p-5">
                <SectionTitle>About</SectionTitle>
                <p className="text-sm leading-relaxed text-slate-700">{org.description}</p>
                <SectionTitle>Objectives</SectionTitle>
                <ul className="space-y-1.5">
                  {org.objectives.map((o) => (
                    <li key={o} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /> {o}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
            <div className="flex flex-col gap-4">
              <Card className="p-4">
                <SectionTitle>Leadership</SectionTitle>
                <div className="flex flex-col gap-2.5">
                  {leaders.map((l) => (
                    <Link
                      key={l.id}
                      href={`/profile/${l.id}`}
                      className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-slate-50"
                    >
                      <Avatar name={initials(l.name)} src={l.avatar} color={colorFor(l.name)} size={34} />
                      <span>
                        <span className="block text-sm font-bold text-navy">{l.name}</span>
                        <span className="block text-[11px] text-slate-500">
                          {org.leaderTitle ?? "President"}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
                <div className="mt-3 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500">
                      <GraduationCap className="h-4.5 w-4.5 h-[18px] w-[18px]" />
                    </span>
                    <span>
                      {faculty && (
                        <Link href={`/profile/${faculty.id}`} className="font-bold text-navy hover:underline">
                          {faculty.name}
                        </Link>
                      )}
                      <span className="block text-[11px] text-slate-500">Faculty coordinator</span>
                    </span>
                  </div>
                </div>
              </Card>
              <Card className="p-4">
                <SectionTitle>Quick facts</SectionTitle>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Members</dt>
                    <dd className="font-bold text-navy">
                      {approvedCount}
                      {org.memberCapacity !== undefined ? ` / ${org.memberCapacity}` : ""}
                    </dd>
                  </div>
                  {waitlist.length > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Waitlist</dt>
                      <dd className="font-bold text-amber-600">{waitlist.length} waiting</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Category</dt>
                    <dd className="font-bold text-navy">{CAT_LABEL[org.category]}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-bold text-navy">{org.recruiting ? "Recruiting" : "Roster full"}</dd>
                  </div>
                </dl>
              </Card>
            </div>
          </div>
        )}

        {tab === "feed" && (
          <div className="flex flex-col gap-4">
            {isLeader && (
              <Card className="p-3">
                <details>
                  <summary className="cursor-pointer text-sm font-bold text-slate-600">
                    ✍️ Post to {org.name}
                  </summary>
                  <ActionForm action={createPost} resetOnSuccess className="mt-3 flex flex-col gap-2">
                    <input type="hidden" name="asOrg" value={org.id} />
                    <input type="hidden" name="kind" value="general" />
                    <textarea
                      name="content"
                      rows={2}
                      required
                      maxLength={2000}
                      placeholder="Share an announcement, result or update…"
                      className={cn(inputCls, "resize-none")}
                    />
                    <div className="flex justify-end">
                      <button className={btnPrimary}>Publish post</button>
                    </div>
                  </ActionForm>
                </details>
              </Card>
            )}
            {orgPosts.length === 0 && (
              <EmptyState
                icon={Users}
                title="No posts yet"
                body={`Posts from ${org.name} will appear here and in the school feed.`}
              />
            )}
            {orgPosts.map((vm) => (
              <PostCard
                key={vm.post.id}
                vm={vm}
                meId={me.user.id}
                path={`/communities/${org.slug}?tab=feed`}
              />
            ))}
          </div>
        )}

        {tab === "threads" && (
          <div className="flex flex-col gap-4">
            {!isMember && !isLeader && (
              <Card className="border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-800">
                Join {org.name} to unlock members-only threads. Public threads are listed below.
              </Card>
            )}

            {isLeader && (
              <Card className="p-3">
                <details>
                  <summary className="cursor-pointer text-sm font-bold text-slate-600">
                    + Start a thread
                  </summary>
                  <ActionForm action={createThread} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="orgId" value={org.id} />
                    <input
                      name="title"
                      placeholder="Thread title"
                      maxLength={120}
                      className={`${inputCls} sm:col-span-2`}
                      required
                    />
                    <textarea
                      name="content"
                      rows={3}
                      placeholder="Start the discussion…"
                      maxLength={2000}
                      className={`${inputCls} resize-none sm:col-span-2`}
                      required
                    />
                    <select
                      name="visibility"
                      defaultValue="members"
                      className={selectCls}
                      aria-label="Who can see this thread"
                    >
                      <option value="members">Members only</option>
                      <option value="public">Public</option>
                    </select>
                    <select
                      name="postPolicy"
                      defaultValue="members"
                      className={selectCls}
                      aria-label="Who can reply"
                    >
                      <option value="members">Everyone in the thread can reply</option>
                      <option value="adminOnly">Leaders only can reply</option>
                    </select>
                    <div className="flex justify-end sm:col-span-2">
                      <button className={btnPrimary}>
                        <MessageSquare className="h-4 w-4" /> Create thread
                      </button>
                    </div>
                  </ActionForm>
                </details>
              </Card>
            )}

            {threads.length === 0 && (
              <EmptyState
                icon={MessageSquare}
                title="No threads yet"
                body={
                  isLeader
                    ? "Start the first discussion for your members."
                    : "Threads from this organisation will appear here."
                }
              />
            )}

            {threads.map((thread) => {
              const author = getUser(db, thread.authorId);
              const threadComments = (db.threadComments || [])
                .filter((comment) => comment.threadId === thread.id)
                .sort((a, b) => a.createdAt - b.createdAt);
              const canReply = canPostInThread(thread, { isLeader, isMember });

              return (
                <Card key={thread.id} className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {thread.pinned && (
                      <Badge tone="amber">
                        <Pin className="h-3 w-3" /> Pinned
                      </Badge>
                    )}
                    <h3 className="font-bold text-navy">{thread.title}</h3>
                    <Badge tone={thread.visibility === "public" ? "blue" : "slate"}>
                      {thread.visibility === "public" ? "Public" : "Members only"}
                    </Badge>
                    <Badge tone={thread.postPolicy === "adminOnly" ? "amber" : "teal"}>
                      {thread.postPolicy === "adminOnly" ? "Leaders reply" : "Open replies"}
                    </Badge>
                    {isLeader && (
                      <ActionForm action={deleteThread} className="ml-auto" hideError>
                        <input type="hidden" name="threadId" value={thread.id} />
                        <button
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
                          aria-label={`Delete thread ${thread.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </ActionForm>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Started by{" "}
                    {author ? (
                      <Link href={`/profile/${author.id}`} className="text-navy hover:underline">
                        {author.name}
                      </Link>
                    ) : (
                      "a leader"
                    )}{" "}
                    · {timeAgo(thread.createdAt)}
                  </p>
                  {thread.content && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {thread.content}
                    </p>
                  )}

                  {threadComments.length > 0 && (
                    <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3">
                      {threadComments.map((comment) => {
                        const commentAuthor = getUser(db, comment.userId);
                        const canDeleteComment = comment.userId === me.user.id || isLeader;
                        return (
                          <div key={comment.id} className="flex items-start gap-2.5">
                            <Avatar
                              name={initials(commentAuthor?.name ?? "?")}
                              src={commentAuthor?.avatar}
                              color={colorFor(commentAuthor?.name ?? "?")}
                              size={28}
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/profile/${commentAuthor?.id ?? ""}`}
                                className="text-xs font-bold text-navy hover:underline"
                              >
                                {commentAuthor?.name ?? "Student"}
                              </Link>
                              <p className="whitespace-pre-wrap text-sm text-slate-700">{comment.content}</p>
                            </div>
                            {canDeleteComment && (
                              <ActionForm action={deleteThreadComment} hideError>
                                <input type="hidden" name="commentId" value={comment.id} />
                                <button
                                  className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                                  aria-label="Delete reply"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </ActionForm>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {canReply ? (
                    <ActionForm
                      action={createThreadComment}
                      resetOnSuccess
                      className="mt-3 flex items-center gap-2"
                    >
                      <input type="hidden" name="threadId" value={thread.id} />
                      <input
                        name="content"
                        placeholder="Write a reply…"
                        maxLength={500}
                        required
                        className={cn(inputCls, "min-w-0 flex-1")}
                        aria-label={`Reply to ${thread.title}`}
                      />
                      <button
                        type="submit"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand text-white transition hover:bg-blue-700"
                        aria-label="Post reply"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </ActionForm>
                  ) : (
                    <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                      {thread.postPolicy === "adminOnly"
                        ? "Only leaders can reply in this thread."
                        : "Join this organisation to reply."}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {tab === "events" && (
          <div className="flex flex-col gap-4">
            {isLeader && (
              <Card className="p-3">
                <details>
                  <summary className="cursor-pointer text-sm font-bold text-slate-600">
                    + Create an event
                  </summary>
                  <EventBuilder orgId={org.id} />
                </details>
              </Card>
            )}
            {orgEvents.length === 0 && (
              <EmptyState
                icon={CalendarDays}
                title="No events yet"
                body={
                  isLeader
                    ? "Create the first event for this organisation."
                    : "Events from this organisation will appear here and in EventHub."
                }
              />
            )}
            {orgEvents.map((e) => (
              <Link key={e.id} href={`/events/${e.id}`}>
                <Card className="flex gap-3 p-3 transition hover:border-blue-200 hover:shadow-md">
                  <span className={cn("hidden w-2 shrink-0 rounded", e.cover)} />
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl text-white text-xs font-bold">
                    <span className={cn("grid h-14 w-14 place-items-center rounded-xl", e.cover)}>
                      <CalendarDays className="h-5 w-5" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-bold text-navy">{e.title}</span>
                      <Badge tone={e.status === "open" ? "green" : "slate"}>{e.status}</Badge>
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {e.category} · {fmtDateLine(e.startsAt)}
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" /> {e.venue} · <Users className="h-3 w-3" />{" "}
                      {db.registrations.filter((r) => r.eventId === e.id && r.status === "approved").length}/
                      {e.capacity}
                    </span>
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        )}

        {tab === "members" && (
          <div className="flex flex-col gap-5">
            {isLeader && requests.length > 0 && (
              <Card className="border-amber-200 bg-amber-50/60 p-4">
                <SectionTitle>Join requests ({requests.length})</SectionTitle>
                <div className="flex flex-col gap-3">
                  {requests.map((rq) => {
                    const u = getUser(db, rq.userId);
                    if (!u) return null;
                    return (
                      <div key={rq.id} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
                        <Avatar name={initials(u.name)} src={u.avatar} color={colorFor(u.name)} size={38} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/profile/${u.id}`}
                            className="block font-bold text-navy hover:underline"
                          >
                            {u.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {u.grade} · {timeAgo(rq.requestedAt)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <ActionForm action={decideMembership}>
                            <input type="hidden" name="membershipId" value={rq.id} />
                            <input type="hidden" name="decision" value="approve" />
                            <button className={cn(btnPrimary, "px-3 py-1.5 text-xs")}>Approve</button>
                          </ActionForm>
                          <ActionForm action={decideMembership}>
                            <input type="hidden" name="membershipId" value={rq.id} />
                            <input type="hidden" name="decision" value="reject" />
                            <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>Decline</button>
                          </ActionForm>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {isLeader && waitlist.length > 0 && (
              <Card className="border-blue-200 p-4">
                <SectionTitle right={<Badge tone="blue">{waitlist.length} waiting</Badge>}>
                  Waitlist — promoted automatically when a spot opens
                </SectionTitle>
                <div className="flex flex-col gap-3">
                  {waitlist.map((rq, index) => {
                    const u = getUser(db, rq.userId);
                    if (!u) return null;
                    return (
                      <div
                        key={rq.id}
                        className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                          #{index + 1}
                        </span>
                        <Avatar name={initials(u.name)} src={u.avatar} color={colorFor(u.name)} size={38} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/profile/${u.id}`}
                            className="block font-bold text-navy hover:underline"
                          >
                            {u.name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {u.grade} · joined {timeAgo(rq.requestedAt)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <ActionForm action={decideMembership}>
                            <input type="hidden" name="membershipId" value={rq.id} />
                            <input type="hidden" name="decision" value="approve" />
                            <button className={cn(btnPrimary, "px-3 py-1.5 text-xs")}>Promote</button>
                          </ActionForm>
                          <ActionForm action={decideMembership}>
                            <input type="hidden" name="membershipId" value={rq.id} />
                            <input type="hidden" name="decision" value="reject" />
                            <button className={cn(btnOutline, "px-3 py-1.5 text-xs")}>Remove</button>
                          </ActionForm>
                        </div>
                      </div>
                    );
                  })}
                  {rosterFull && (
                    <p className="text-xs text-slate-500">
                      The roster is at capacity ({org.memberCapacity}). Remove or decline a member first — or
                      leave it to the automatic promotion when someone leaves.
                    </p>
                  )}
                </div>
              </Card>
            )}

            <Card className="p-4">
              <SectionTitle
                right={
                  <Badge tone="slate">
                    {approvedCount}
                    {org.memberCapacity !== undefined ? ` / ${org.memberCapacity}` : ""}
                  </Badge>
                }
              >
                Members
              </SectionTitle>
              <div className="grid gap-2 sm:grid-cols-2">
                {members.map((u) => {
                  const isOrgLeader = leaders.some((l) => l.id === u.id);
                  return (
                    <Link
                      key={u.id}
                      href={`/profile/${u.id}`}
                      className="flex items-center gap-2.5 rounded-xl p-2 transition hover:bg-slate-50"
                    >
                      <Avatar name={initials(u.name)} src={u.avatar} color={colorFor(u.name)} size={36} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-sm font-bold text-navy">
                          {u.name}
                          {isOrgLeader && <Badge tone="amber">{org.leaderTitle ?? "Leader"}</Badge>}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">{u.grade}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
              {isLeader && members.filter((u) => u.id !== me.user.id).length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Manage roster
                  </p>
                  <div className="flex flex-col gap-2">
                    {members
                      .filter((u) => !leaders.some((l) => l.id === u.id))
                      .slice(0, 6)
                      .map((u) => {
                        const m = db.memberships.find(
                          (x) => x.orgId === org.id && x.userId === u.id && x.status === "approved",
                        );
                        if (!m) return null;
                        return (
                          <div key={u.id} className="flex items-center gap-2 text-sm">
                            <span className="flex-1 text-slate-600">{u.name}</span>
                            <ActionForm action={decideMembership}>
                              <input type="hidden" name="membershipId" value={m.id} />
                              <input type="hidden" name="decision" value="remove" />
                              <button className={cn(btnDanger, "px-2.5 py-1 text-xs")}>Remove</button>
                            </ActionForm>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function EventBuilder({ orgId }: { orgId: string }) {
  return (
    <ActionForm action={createOrgEvent} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
      <input name="title" placeholder="Event title" className={inputCls + " sm:col-span-2"} required />
      <textarea
        name="description"
        rows={2}
        placeholder="Description"
        className={inputCls + " resize-none sm:col-span-2"}
      />
      <input
        name="category"
        list="ev-cats"
        placeholder="Category"
        defaultValue="Meeting"
        className={inputCls}
      />
      <input name="venue" placeholder="Venue" className={inputCls} />
      <input type="hidden" value="" />
      <input name="startsAt" type="datetime-local" className={inputCls} required aria-label="Starts" />
      <input name="endsAt" type="datetime-local" className={inputCls} aria-label="Ends" />
      <input
        name="regDeadline"
        type="datetime-local"
        className={inputCls}
        aria-label="Registration deadline"
      />
      <input
        name="capacity"
        type="number"
        min={1}
        placeholder="Capacity"
        defaultValue={40}
        className={inputCls}
      />
      <input name="eligibility" placeholder="Eligibility" defaultValue="All students" className={inputCls} />
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 sm:col-span-2">
        <input type="checkbox" name="approvalRequired" className="rounded" /> Require approval for
        registrations
      </label>
      <datalist id="ev-cats">
        {EVENT_CATEGORIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <input type="hidden" name="orgId" value={orgId} />
      <div className="sm:col-span-2 flex justify-end">
        <button className={btnPrimary}>Create event</button>
      </div>
    </ActionForm>
  );
}
