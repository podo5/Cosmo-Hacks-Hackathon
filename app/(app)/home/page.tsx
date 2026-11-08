import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  MessageCircle,
  Sparkles,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { canAnnounce, getDb, isLeaderOf, leaderOrgIds, sortedPosts, upcomingEvents } from "@/lib/db";
import { postView } from "@/lib/view";
import { colorFor, initials } from "@/lib/format";
import { PostCard } from "@/components/post-card";
import { PostComposer } from "@/components/post-composer";
import { PersistFilter } from "@/components/persist-filter";
import { Avatar, Card, EmptyState, SectionTitle, cn } from "@/components/ui";
import { createPost } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ filter?: string }> };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "announcement", label: "Announcements" },
  { key: "event", label: "Events" },
  { key: "opportunity", label: "Opportunities" },
  { key: "achievement", label: "Achievements" },
] as const;

export default async function HomePage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const params = await searchParams;
  const filter = params.filter ?? "all";

  const all = sortedPosts(db);
  const posts = (filter === "all" ? all : all.filter((p) => p.kind === filter)).map((p) =>
    postView(db, me.user.id, p, isLeaderOf),
  );

  const nextEvent = upcomingEvents(db)[0];
  const myOrgs = leaderOrgIds(db, me.user.id)
    .map((id) => db.orgs.find((o) => o.id === id))
    .filter((o): o is (typeof db)["orgs"][number] => Boolean(o));

  const firstName = me.user.name.split(" ")[0];

  const upcomingCount = db.events.filter((e) => e.status === "open").length;
  const pendingInvites = db.teamApps.filter((a) => a.userId === me.user.id && a.status === "pending").length;
  const achievements = db.achievements.filter((a) => a.userId === me.user.id).length;
  const memberships = db.memberships.filter((m) => m.userId === me.user.id && m.status === "approved").length;
  const profileComplete = Math.min(
    100,
    (memberships > 0 ? 40 : 0) + (achievements > 0 ? 30 : 0) + (me.user.bio ? 30 : 0),
  );

  const daysUntil = nextEvent ? Math.max(0, Math.ceil((nextEvent.startsAt - Date.now()) / 86_400_000)) : null;

  return (
    <div className="space-y-5">
      {/* Hero banner */}
      <section className="relative overflow-hidden rounded-2xl bg-navy text-white shadow-lg">
        <div
          aria-hidden
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{
            backgroundImage: "url('https://images.unsplash.com/photo-1562774053-701939374585?w=1600&q=80')",
          }}
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/40" />

        <div className="relative z-10 flex min-h-[220px] flex-col justify-between gap-6 p-6 md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-200">
                Silverwood School
              </p>
              <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight md:text-3xl">
                Welcome back, {firstName}!
              </h1>
              <p className="mt-1.5 text-sm text-slate-300">
                Explore. Participate. Belong. Everything campus, in one place.
              </p>
            </div>
            <Link
              href={`/profile/${me.user.id}`}
              aria-label="Open your profile"
              className="hidden shrink-0 rounded-full ring-2 ring-white/30 transition hover:ring-white/60 sm:block"
            >
              <Avatar
                name={initials(me.user.name)}
                src={me.user.avatar}
                color={colorFor(me.user.name)}
                size={44}
              />
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/events"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-navy transition hover:bg-blue-50"
            >
              <CalendarDays className="h-4 w-4" /> Discover events
            </Link>
            <Link
              href="/communities"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              <Users className="h-4 w-4" /> Browse clubs
            </Link>
            {nextEvent && (
              <Link
                href={`/events/${nextEvent.id}`}
                className="ml-auto inline-flex items-center gap-2 rounded-full bg-black/35 px-3.5 py-1.5 text-xs font-medium text-blue-50 backdrop-blur transition hover:bg-black/50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {daysUntil === 0
                  ? `Today: ${nextEvent.title}`
                  : `${daysUntil} day${daysUntil === 1 ? "" : "s"} until ${nextEvent.title}`}
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main feed */}
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          <Card className="p-4">
            <PostComposer
              action={createPost}
              meFirstName={firstName}
              canAnnounce={canAnnounce(db, me.user.id)}
              myOrgs={myOrgs.map((o) => ({ id: o.id, name: o.name }))}
            />
          </Card>

          <PersistFilter current={filter} hasFilter={Boolean(params.filter)} />

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((f) => (
              <Link
                key={f.key}
                href={`/home?filter=${f.key}`}
                scroll={false}
                className={cn(
                  "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  filter === f.key
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {f.label}
              </Link>
            ))}
          </div>

          <div className="space-y-4">
            {posts.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="Nothing here yet"
                body="Try a different filter, or be the first to post something."
              />
            ) : (
              posts.map((vm) => (
                <PostCard key={vm.post.id} vm={vm} meId={me.user.id} path={`/home?filter=${filter}`} />
              ))
            )}
          </div>
        </div>

        {/* Right rail */}
        <aside className="order-1 min-w-0 space-y-4 lg:order-2">
          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={CalendarDays} label="Upcoming events" value={upcomingCount} tone="blue" />
            <StatCard icon={Users} label="Team invites" value={pendingInvites} tone="green" />
            <StatCard icon={Sparkles} label="Achievements" value={achievements} tone="amber" />
            <StatCard
              icon={UtensilsCrossed}
              label="Profile complete"
              value={`${profileComplete}%`}
              tone="teal"
            />
          </div>

          <Card className="p-4">
            <SectionTitle>Quick actions</SectionTitle>
            <div className="flex flex-col gap-2">
              <QuickAction
                href="/events"
                icon={CalendarDays}
                label="Register for events"
                subtitle="Browse upcoming campus events"
              />
              <QuickAction
                href="/teams"
                icon={Users}
                label="Find a team"
                subtitle="Join or start a team project"
              />
              <QuickAction
                href="/canteen"
                icon={UtensilsCrossed}
                label="Order food"
                subtitle="Pre-order and skip the canteen queue"
              />
              <QuickAction
                href="/feedback"
                icon={MessageCircle}
                label="Submit feedback"
                subtitle="Raise an issue with the council"
              />
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle>Campus services</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              <ServiceLink href="/canteen" emoji="🍽️" label="SmartCanteen" />
              <ServiceLink href="/feedback" emoji="💬" label="FeedbackHub" />
              <ServiceLink href="/volunteer" emoji="🤝" label="VolunteerHub" />
              <ServiceLink href="/lost-found" emoji="🔎" label="Lost & Found" />
              <ServiceLink href="/knowledge" emoji="📚" label="Knowledge Exchange" />
              <ServiceLink href="/help" emoji="❓" label="Help centre" />
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/50 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
                <ShieldBadge className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy">Student Council</p>
                <p className="text-[11px] text-slate-500">Together for a better campus</p>
              </div>
              <Link
                href="/council"
                className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand hover:underline"
              >
                View <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </Card>

          {myOrgs.length > 0 && (
            <Card className="p-4">
              <SectionTitle>Your clubs</SectionTitle>
              <div className="flex flex-col gap-1">
                {myOrgs.map((org) => (
                  <Link
                    key={org.id}
                    href={`/communities/${org.slug}`}
                    className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition hover:bg-slate-50"
                  >
                    <Avatar name={org.name} emoji={org.emoji} color="bg-navy" size={30} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">
                      {org.name}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-300" />
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  tone: "blue" | "green" | "amber" | "teal";
}) {
  const toneCls: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    teal: "bg-teal-50 text-teal-600",
  };
  return (
    <Card className="flex items-center gap-3 p-3.5">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", toneCls[tone])}>
        <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-lg font-extrabold leading-tight text-navy">{value}</p>
        <p className="truncate text-[11px] text-slate-500">{label}</p>
      </div>
    </Card>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  subtitle,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  subtitle: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:border-blue-200 hover:bg-slate-50"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-600">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-navy">{label}</span>
        <span className="block truncate text-[11px] text-slate-500">{subtitle}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </Link>
  );
}

function ServiceLink({ href, emoji, label }: { href: string; emoji: string; label: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-navy transition hover:border-blue-200 hover:bg-slate-50"
    >
      <span className="text-base">{emoji}</span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

function ShieldBadge(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      {...props}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
