import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  GraduationCap,
  Mail,
  Medal,
  Pencil,
  Trophy,
  UserPlus,
  UserMinus,
  Ban,
  Flag,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { eventsAttended, getDb, getOrg, getUser, leaderOrgIds } from "@/lib/db";
import { isBlockedEitherWay } from "@/lib/policy";
import { Badge, Card, EmptyState, SectionTitle, btnOutline, btnPrimary, inputCls, cn } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { AvatarUpload } from "@/components/avatar-upload";
import { updateProfile, followUser, unfollowUser, blockUser, unblockUser, reportUser } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function ProfilePage({ params }: Props) {
  const { id } = await params;
  const db = getDb();
  const me = await requireMe(db);
  const user = getUser(db, id);
  if (!user) notFound();

  const isSelf = user.id === me.user.id;
  const isFollowing = (db.follows || []).some(
    (f) => f.followerId === me.user.id && f.followingId === user.id,
  );
  const isBlocked = (db.blocked || []).some((b) => b.blockerId === me.user.id && b.blockedId === user.id);
  const blockedEitherWay = isBlockedEitherWay(db.blocked, me.user.id, user.id);
  const followerCount = (db.follows || []).filter((f) => f.followingId === user.id).length;
  const followingCount = (db.follows || []).filter((f) => f.followerId === user.id).length;
  const organizations = db.memberships
    .filter((m) => m.userId === user.id && m.status === "approved")
    .map((m) => getOrg(db, m.orgId))
    .filter((o): o is import("@/lib/types").Organisation => Boolean(o));
  const leadership = leaderOrgIds(db, user.id)
    .map((oid) => getOrg(db, oid))
    .filter((o): o is import("@/lib/types").Organisation => Boolean(o));
  const events = eventsAttended(db, user.id);
  const roles = db.userRoles.filter((r) => r.userId === user.id).map((r) => r.role.replace(/_/g, " "));
  const knowledgeResources = (db.resources || []).filter(
    (r) => r.userId === user.id && r.status === "active",
  );
  const knowledgeDownloads = (db.resourceDownloads || []).filter((d) =>
    knowledgeResources.some((r) => r.id === d.resourceId),
  ).length;
  const knowledgeHelpful = knowledgeResources.reduce((sum, r) => sum + (r.helpfulBy?.length ?? 0), 0);
  const booksShared = (db.bookListings || []).filter((b) => b.userId === user.id).length;
  const requestsFulfilled = (db.resourceRequests || []).filter((r) => r.fulfilledBy === user.id).length;
  const isKnowledgeContributor =
    knowledgeHelpful >= 2 || knowledgeResources.length >= 2 || requestsFulfilled >= 1;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Link
        href="/home"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>

      {/* Header card */}
      <Card className="overflow-hidden">
        <div className="g-navy h-28" />
        <div className="px-5 pb-5">
          <div className="-mt-9 flex items-end justify-between">
            <div className="grid h-20 w-20 place-items-center rounded-2xl border-4 border-white bg-white text-2xl font-extrabold text-navy shadow-md overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                [...user.name]
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((s) => s.toUpperCase())
                  .join("")
              )}
            </div>
            {!isSelf && (
              <div className="mb-1 flex flex-wrap justify-end gap-2">
                <ActionForm action={isFollowing ? unfollowUser : followUser}>
                  <input type="hidden" name="targetId" value={user.id} />
                  <button
                    type="submit"
                    className={cn(isFollowing ? btnOutline : btnPrimary, "flex items-center gap-1.5")}
                  >
                    {isFollowing ? (
                      <>
                        <UserMinus className="h-3.5 w-3.5" /> Unfollow
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" /> Follow
                      </>
                    )}
                  </button>
                </ActionForm>
                <ActionForm action={isBlocked ? unblockUser : blockUser}>
                  <input type="hidden" name="targetId" value={user.id} />
                  <button type="submit" className={cn(btnOutline, "flex items-center gap-1.5 text-rose-600")}>
                    <Ban className="h-3.5 w-3.5" /> {isBlocked ? "Unblock" : "Block"}
                  </button>
                </ActionForm>
                {!blockedEitherWay && (
                  <Link
                    href={`/messages/new?to=${user.id}`}
                    className={cn(btnOutline, "flex items-center gap-1.5")}
                  >
                    <Mail className="h-3.5 w-3.5" /> Message
                  </Link>
                )}
                <details className="relative">
                  <summary
                    className={cn(
                      btnOutline,
                      "flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden",
                    )}
                  >
                    <Flag className="h-3.5 w-3.5" /> Report
                  </summary>
                  <div className="absolute right-0 top-10 z-20 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    <p className="mb-1 text-[11px] text-slate-500">
                      Reports go to the student council for review.
                    </p>
                    <ActionForm action={reportUser}>
                      <input type="hidden" name="targetId" value={user.id} />
                      <button className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
                        <Flag className="h-3.5 w-3.5" /> Report this user
                      </button>
                    </ActionForm>
                  </div>
                </details>
              </div>
            )}
            {!isSelf && blockedEitherWay && (
              <p className="mb-2 text-xs font-semibold text-amber-700">
                You can&apos;t message this user because one of you has blocked the other.
              </p>
            )}
            {isSelf && (
              <details className="group mb-1">
                <summary
                  className={cn(btnOutline, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
                >
                  <span className="flex items-center gap-1.5">
                    <Pencil className="h-3.5 w-3.5" /> Edit profile
                  </span>
                </summary>
                <ActionForm
                  action={updateProfile}
                  className="mt-3 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <AvatarUpload name={user.name} avatar={user.avatar} />
                  <textarea
                    name="bio"
                    defaultValue={user.bio}
                    rows={3}
                    maxLength={500}
                    placeholder="Bio"
                    className={inputCls + " resize-none bg-white"}
                  />
                  <input
                    name="skills"
                    defaultValue={user.skills.join(", ")}
                    placeholder="Skills (comma separated)"
                    className={inputCls + " bg-white"}
                  />
                  <input
                    name="interests"
                    defaultValue={user.interests.join(", ")}
                    placeholder="Interests (comma separated)"
                    className={inputCls + " bg-white"}
                  />
                  <div className="flex justify-end">
                    <button className={btnPrimary}>Save changes</button>
                  </div>
                </ActionForm>
              </details>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-extrabold text-navy">{user.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span className="font-semibold">
              <GraduationCap className="mr-1 inline h-4 w-4" />
              {user.grade}
            </span>
            <span className="flex items-center gap-1">
              <Mail className="h-3.5 w-3.5" />
              {user.email.split("@")[0]} @silverwood
            </span>
          </div>
          <div className="mt-2 flex gap-4 text-sm">
            <span>
              <b>{followerCount}</b> <span className="text-slate-400">followers</span>
            </span>
            <span>
              <b>{followingCount}</b> <span className="text-slate-400">following</span>
            </span>
          </div>

          {leadership.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {leadership.map((o) => (
                <Badge key={o.id} tone="amber">
                  {o.leaderTitle ?? "President"} of {o.name}
                </Badge>
              ))}
            </div>
          )}
          {roles.includes("principal") && (
            <Badge tone="navy" className="mt-2.5">
              Principal
            </Badge>
          )}
          {(roles.includes("council_member") || roles.includes("council_president")) && (
            <Badge tone="blue" className="mt-2">
              Student Council {roles.includes("council_president") ? "President" : "Member"}
            </Badge>
          )}

          <p className="mt-3 leading-relaxed text-slate-700">{user.bio}</p>
        </div>
      </Card>

      {/* Stats */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Card className="p-4 text-center">
          <p className="text-xl font-extrabold text-navy">{user.achievements.length}</p>
          <p className="text-[11px] font-semibold text-slate-500">Achievements</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-xl font-extrabold text-navy">{organizations.length}</p>
          <p className="text-[11px] font-semibold text-slate-500">Organisations</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-xl font-extrabold text-navy">{events.length}</p>
          <p className="text-[11px] font-semibold text-slate-500">Events attended</p>
        </Card>
      </div>

      {/* Knowledge contributions */}
      <Card className="mt-4 p-5">
        <SectionTitle
          right={isKnowledgeContributor ? <Badge tone="amber">🏅 Knowledge Contributor</Badge> : undefined}
        >
          Knowledge contributions
        </SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <p className="text-lg font-extrabold text-navy">{knowledgeResources.length}</p>
            <p className="text-[11px] font-semibold text-slate-500">Resources uploaded</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <p className="text-lg font-extrabold text-navy">{knowledgeDownloads}</p>
            <p className="text-[11px] font-semibold text-slate-500">Downloads received</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <p className="text-lg font-extrabold text-navy">{knowledgeHelpful}</p>
            <p className="text-[11px] font-semibold text-slate-500">Helpful votes</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-center">
            <p className="text-lg font-extrabold text-navy">{booksShared + requestsFulfilled}</p>
            <p className="text-[11px] font-semibold text-slate-500">Books shared + requests met</p>
          </div>
        </div>
        {knowledgeResources.length === 0 && booksShared === 0 && requestsFulfilled === 0 && (
          <p className="mt-3 text-sm text-slate-400">
            {isSelf ? (
              <>
                Share a resource to start building your contribution record.{" "}
                <Link href="/knowledge/upload" className="font-semibold text-brand hover:underline">
                  Upload a resource →
                </Link>
              </>
            ) : (
              "No Knowledge Exchange contributions yet."
            )}
          </p>
        )}
        {knowledgeResources.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5">
            {knowledgeResources.slice(0, 4).map((resource) => (
              <Link
                key={resource.id}
                href={`/knowledge/${resource.id}`}
                className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm text-slate-700 transition hover:bg-slate-50"
              >
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">
                  {resource.category.replace("-", " ")}
                </span>
                <span className="min-w-0 flex-1 truncate">{resource.title}</span>
                <span className="text-[11px] text-slate-400">{resource.downloads} ↓</span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Skills & interests */}
      <Card className="mt-4 p-5">
        <SectionTitle>Skills & interests</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {user.skills.map((s) => (
            <Badge key={s} tone="blue">
              {s}
            </Badge>
          ))}
          {user.interests.map((s) => (
            <Badge key={s} tone="navy">
              {s}
            </Badge>
          ))}
          {user.skills.length === 0 && user.interests.length === 0 && (
            <p className="text-sm text-slate-400">No skills added yet.</p>
          )}
        </div>
      </Card>

      {/* Memberships */}
      <Card className="mt-4 p-5">
        <SectionTitle>Organisation memberships</SectionTitle>
        {organizations.length === 0 ? (
          <p className="text-sm text-slate-400">
            Not a member of any organisation yet.{" "}
            <Link href="/communities" className="font-semibold text-brand hover:underline">
              Browse communities →
            </Link>
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {organizations.map((o) => (
              <Link
                key={o.id}
                href={`/communities/${o.slug}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-200"
              >
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-slate-50 text-xl">
                  {o.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-navy">{o.name}</span>
                  <span className="block text-[11px] text-slate-500">Member · approved</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Achievements */}
      <Card className="mt-4 p-5">
        <SectionTitle>Achievements</SectionTitle>
        {user.achievements.length === 0 ? (
          <EmptyState icon={Trophy} title="No achievements yet" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {user.achievements.map((a, i) => {
              const org = a.orgId ? getOrg(db, a.orgId) : undefined;
              return (
                <div key={i} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                      a.level === "school"
                        ? "bg-amber-50 text-amber-500"
                        : a.level === "org"
                          ? "bg-blue-50 text-brand"
                          : "bg-slate-100 text-slate-400",
                    )}
                  >
                    {a.level === "school" ? <Trophy className="h-5 w-5" /> : <Medal className="h-5 w-5" />}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-navy">{a.title}</p>
                    <p className="mt-0.5 text-xs">
                      <Badge tone={a.level === "school" ? "amber" : a.level === "org" ? "blue" : "slate"}>
                        {a.level === "school"
                          ? "School-verified"
                          : a.level === "org"
                            ? `Verified by ${org?.name ?? "org"}`
                            : "Self-reported"}
                      </Badge>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Events */}
      <Card className="mt-4 mb-4 p-5">
        <SectionTitle>Events participated</SectionTitle>
        {events.length === 0 ? (
          <p className="text-sm text-slate-400">
            No events yet.{" "}
            <Link href="/events" className="font-semibold text-brand hover:underline">
              Discover events →
            </Link>
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {events.map((e) => (
              <Link
                key={e.id}
                href={`/events/${e.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-200"
              >
                <span className={cn("grid h-9 w-9 place-items-center rounded-lg text-white", e.cover)}>
                  <CalendarDays className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-navy">{e.title}</span>
                  <span className="block text-[11px] text-slate-500">{e.category}</span>
                </span>
                <span className="text-xs font-bold text-emerald-600">Attended ✓</span>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* User's recent posts */}
      <Card className="p-5">
        <SectionTitle>Recent campus activity</SectionTitle>
        <div className="flex flex-col gap-2">
          {db.posts
            .filter((p) => p.authorUserId === user.id)
            .slice(0, 3)
            .map((p) => {
              return (
                <div key={p.id} className="rounded-xl bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-bold uppercase tracking-wide">{p.kind}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-700">{p.content}</p>
                </div>
              );
            })}
          {db.posts.filter((p) => p.authorUserId === user.id).length === 0 && (
            <p className="text-sm text-slate-400">No posts yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
