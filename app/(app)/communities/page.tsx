import Image from "next/image";
import Link from "next/link";
import { Compass, Search, Users } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { activeMembership, getDb, orgMemberCount } from "@/lib/db";
import { CAT_LABEL } from "@/lib/view";
import { cn, Avatar, Badge, Card, EmptyState, btnPrimary, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { requestMembership } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string; cat?: string }> };

const CATS = [
  { key: "all", label: "All" },
  { key: "sports", label: "Sports" },
  { key: "tech", label: "Tech" },
  { key: "academic", label: "Academic" },
  { key: "arts", label: "Arts" },
  { key: "action_group", label: "Action Groups" },
] as const;

export default async function CommunitiesPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { q = "", cat = "all" } = await searchParams;

  const query = q.toLowerCase();
  const orgs = db.orgs
    .filter((o) => (cat === "all" ? true : o.category === (cat as keyof typeof CAT_LABEL)))
    .filter(
      (o) => !query || o.name.toLowerCase().includes(query) || o.description.toLowerCase().includes(query),
    )
    .sort((a, b) => Number(b.verified) - Number(a.verified));

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">Campus Communities</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Every club, team and action group at {db.school.name}.
          </p>
        </div>
        <Badge tone="navy" className="hidden sm:inline-flex">
          <Users className="h-3.5 w-3.5" /> {db.orgs.length} organisations
        </Badge>
      </div>

      {/* Search + filters */}
      <form className="relative mt-5" action="/communities" method="get">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search organisations…"
          className={cn(inputCls, "py-2.5 pl-10")}
        />
        {cat !== "all" && <input type="hidden" name="cat" value={cat} />}
      </form>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
        {CATS.map((c) => {
          const params = new URLSearchParams();
          if (q) params.set("q", q);
          if (c.key !== "all") params.set("cat", c.key);
          const qs = params.toString();
          return (
            <Link
              key={c.key}
              href={`/communities${qs ? `?${qs}` : ""}`}
              scroll={false}
              className={cn(
                "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                cat === c.key
                  ? "border-brand bg-brand text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              {c.label}
            </Link>
          );
        })}
      </div>

      {/* Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {orgs.length === 0 && (
          <div className="sm:col-span-2">
            <EmptyState
              icon={Compass}
              title="No organisations found"
              body="Try a different search or category."
              action={
                <Link href="/communities" className="text-sm font-semibold text-brand hover:underline">
                  Browse all communities
                </Link>
              }
            />
          </div>
        )}
        {orgs.map((o) => {
          const state = activeMembership(db, o.id, me.user.id);
          const members = orgMemberCount(db, o);
          return (
            <Card key={o.id} className="flex flex-col overflow-hidden">
              <Link href={`/communities/${o.slug}`}>
                {o.cover.startsWith("http") ? (
                  <div className="relative h-24">
                    <Image
                      src={o.cover}
                      alt={`${o.name} cover`}
                      fill
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className={cn("h-24", o.cover)} />
                )}
              </Link>
              <div className="-mt-5 flex items-end justify-between px-4">
                <Link href={`/communities/${o.slug}`}>
                  <Avatar name="" emoji={o.emoji} color="bg-navy" size={44} ring />
                </Link>
                {state === "member" ? (
                  <Badge tone="green">Member</Badge>
                ) : state === "pending" ? (
                  <Badge tone="amber">Requested</Badge>
                ) : state === "waitlisted" ? (
                  <Badge tone="amber">Waitlisted</Badge>
                ) : (
                  <ActionForm action={requestMembership}>
                    <input type="hidden" name="orgId" value={o.id} />
                    <button className={cn(btnPrimary, "px-3 py-1.5 text-xs")}>
                      {o.memberCapacity !== undefined && members >= o.memberCapacity
                        ? "Join waitlist"
                        : "Join"}
                    </button>
                  </ActionForm>
                )}
              </div>
              <div className="flex-1 px-4 pb-4 pt-2">
                <Link
                  href={`/communities/${o.slug}`}
                  className="flex items-center gap-1.5 font-bold text-navy hover:underline"
                >
                  {o.name}
                  {o.verified && <span className="text-teal-500">✓</span>}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  {CAT_LABEL[o.category]} · {members}
                  {o.memberCapacity !== undefined ? ` / ${o.memberCapacity}` : ""} members
                </p>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{o.description}</p>
                {o.recruiting && (
                  <div className="mt-2">
                    <Badge tone="amber">⚽ Recruiting now</Badge>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
