import Link from "next/link";
import { CalendarDays, Search as SearchIcon, User, Users } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, isLeaderOf, sortedPosts } from "@/lib/db";
import { postView } from "@/lib/view";
import { colorFor, fmtDateLine, initials, timeAgo } from "@/lib/format";
import { Avatar, Badge, Card, EmptyState, SectionTitle, inputCls } from "@/components/ui";
import { PostCard } from "@/components/post-card";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { q = "" } = await searchParams;
  const query = q.trim();
  const needle = query.toLowerCase();

  const matches = (value: string | undefined) => Boolean(value?.toLowerCase().includes(needle));

  const posts = query
    ? sortedPosts(db)
        .filter((post) => matches(post.content) || matches(post.linkTitle) || matches(post.attachmentName))
        .slice(0, 20)
        .map((post) => postView(db, me.user.id, post, isLeaderOf))
    : [];

  const events = query
    ? db.events
        .filter((event) => matches(event.title) || matches(event.description) || matches(event.venue))
        .sort((a, b) => a.startsAt - b.startsAt)
        .slice(0, 10)
    : [];

  const people = query
    ? db.users
        .filter(
          (user) =>
            user.id !== me.user.id &&
            (matches(user.name) ||
              matches(user.bio) ||
              user.skills.some(matches) ||
              user.interests.some(matches)),
        )
        .slice(0, 10)
    : [];

  const clubs = query
    ? db.orgs
        .filter((org) => matches(org.name) || matches(org.description) || matches(org.category))
        .slice(0, 10)
    : [];

  const total = posts.length + events.length + people.length + clubs.length;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
        <SearchIcon className="h-6 w-6" /> Search
      </h1>
      <p className="mt-0.5 text-sm text-slate-500">Find people, posts, events and clubs across the school.</p>

      <form action="/search" method="get" role="search" className="mt-5">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            name="q"
            defaultValue={query}
            autoFocus
            placeholder="Search for anything…"
            aria-label="Search Sorum"
            className={`${inputCls} py-2.5 pl-9`}
          />
        </div>
      </form>

      {!query && (
        <div className="mt-6">
          <EmptyState
            icon={SearchIcon}
            title="Start typing to search"
            body="Try a name, a club, an event title or a phrase from a post."
          />
        </div>
      )}

      {query && total === 0 && (
        <div className="mt-6">
          <EmptyState
            icon={SearchIcon}
            title={`No results for “${query}”`}
            body="Check the spelling, or try a broader word like a club name or a person's first name."
          />
        </div>
      )}

      {people.length > 0 && (
        <section className="mt-6">
          <SectionTitle right={<Badge tone="slate">{people.length}</Badge>}>People</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {people.map((user) => (
              <Link
                key={user.id}
                href={`/profile/${user.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-blue-300"
              >
                <Avatar name={initials(user.name)} src={user.avatar} color={colorFor(user.name)} size={36} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-navy">{user.name}</span>
                  <span className="block truncate text-xs text-slate-500">{user.grade}</span>
                </span>
                <User className="ml-auto h-4 w-4 text-slate-300" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {clubs.length > 0 && (
        <section className="mt-6">
          <SectionTitle right={<Badge tone="slate">{clubs.length}</Badge>}>
            Clubs & organisations
          </SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {clubs.map((org) => (
              <Link
                key={org.id}
                href={`/communities/${org.slug}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-blue-300"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-50 text-lg">
                  {org.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-navy">{org.name}</span>
                  <span className="block truncate text-xs text-slate-500">{org.description}</span>
                </span>
                <Users className="ml-auto h-4 w-4 text-slate-300" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section className="mt-6">
          <SectionTitle right={<Badge tone="slate">{events.length}</Badge>}>Events</SectionTitle>
          <div className="flex flex-col gap-2">
            {events.map((event) => (
              <Link
                key={event.id}
                href={`/events/${event.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-blue-300"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-navy">{event.title}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {fmtDateLine(event.startsAt)} · {event.venue}
                  </span>
                </span>
                <Badge tone={event.status === "open" ? "green" : "slate"}>{event.status}</Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="mt-6">
          <SectionTitle right={<Badge tone="slate">{posts.length}</Badge>}>Posts</SectionTitle>
          <div className="flex flex-col gap-4">
            {posts.map((vm) => (
              <PostCard key={vm.post.id} vm={vm} meId={me.user.id} path="/search" />
            ))}
          </div>
        </section>
      )}

      {query && total > 0 && (
        <Card className="mt-6 p-4 text-xs text-slate-500">
          Showing results for <b className="text-slate-700">“{query}”</b> · updated {timeAgo(Date.now())}
        </Card>
      )}
    </div>
  );
}
