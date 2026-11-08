import Image from "next/image";
import Link from "next/link";
import { Handshake, UserPlus, Users } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser, getTeam } from "@/lib/db";
import { positionsFilled } from "@/lib/view";
import { colorFor, initials, timeAgo } from "@/lib/format";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  btnOutline,
  btnPrimary,
  cn,
  inputCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { applyTeam, createTeam, decideTeamApp, withdrawTeamApp } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ q?: string }> };

export default async function TeamsPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { q = "" } = await searchParams;
  const query = q.toLowerCase();

  const teams = db.teams
    .filter(
      (t) =>
        !query ||
        t.title.toLowerCase().includes(query) ||
        t.skills.some((s) => s.toLowerCase().includes(query)) ||
        t.description.toLowerCase().includes(query),
    )
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || b.createdAt - a.createdAt);

  const myApps = db.teamApps
    .filter((a) => a.userId === me.user.id && (a.status === "pending" || a.status === "withdrawn"))
    .sort((a, b) => b.appliedAt - a.appliedAt);

  const openEvents = db.events.filter((e) => e.status === "open");

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">TeamFinder</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Find collaborators for competitions, hackathons and projects — or recruit for your own team.
        </p>
      </div>

      <form className="relative mt-5" action="/teams" method="get">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by team name or skill (e.g. React, Arduino)…"
          className={cn(inputCls, "py-2.5")}
        />
      </form>

      {myApps.length > 0 && (
        <Card className="mt-4 p-4">
          <SectionTitle>Your applications</SectionTitle>
          <div className="flex flex-col gap-2">
            {myApps.map((a) => {
              const team = getTeam(db, a.teamId);
              return (
                <div key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-navy">{team?.title}</span>
                    <span className="block text-xs text-slate-500">Applied {timeAgo(a.appliedAt)}</span>
                  </span>
                  <Badge tone={a.status === "pending" ? "amber" : "slate"}>{a.status}</Badge>
                  {a.status === "pending" && (
                    <ActionForm action={withdrawTeamApp}>
                      <input type="hidden" name="appId" value={a.id} />
                      <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>Withdraw</button>
                    </ActionForm>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="mt-4 p-3">
        <details>
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold text-brand">
            <UserPlus className="h-4 w-4" /> Recruit for your own team
          </summary>
          <ActionForm action={createTeam} resetOnSuccess className="mt-3 grid gap-3 sm:grid-cols-2">
            <input
              name="title"
              maxLength={120}
              placeholder="Team title (e.g. Frontend devs needed)"
              className={inputCls + " sm:col-span-2"}
              required
            />
            <textarea
              name="description"
              rows={2}
              maxLength={2000}
              placeholder="What are you building?"
              className={inputCls + " resize-none sm:col-span-2"}
            />
            <input name="skills" placeholder="Skills needed (comma separated)" className={inputCls} />
            <input
              name="positions"
              type="number"
              min={2}
              max={10}
              defaultValue={3}
              placeholder="Open positions"
              className={inputCls}
            />
            <select name="eventId" defaultValue="" className={inputCls + " sm:col-span-2"}>
              <option value="">No linked event</option>
              {openEvents.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
            <div className="flex justify-end sm:col-span-2">
              <button className={btnPrimary}>Publish recruitment post</button>
            </div>
          </ActionForm>
        </details>
      </Card>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {teams.length === 0 && (
          <div className="sm:col-span-2">
            <EmptyState
              icon={Handshake}
              title="No teams match"
              body="Try searching for a different skill, or start your own team above."
              action={
                <Link href="/teams" className="text-sm font-semibold text-brand hover:underline">
                  Clear search
                </Link>
              }
            />
          </div>
        )}
        {teams.map((t) => {
          const creator = getUser(db, t.creatorId);
          if (!creator) return null;
          const filled = positionsFilled(db, t.id, t.creatorId);
          const isCreator = t.creatorId === me.user.id;
          const myApp = db.teamApps.find((a) => a.teamId === t.id && a.userId === me.user.id);
          const apps = db.teamApps
            .filter((a) => a.teamId === t.id && a.status === "pending")
            .sort((a, b) => b.appliedAt - a.appliedAt);
          const accepted = db.teamApps.filter((a) => a.teamId === t.id && a.status === "accepted");
          const event = t.eventId ? db.events.find((e) => e.id === t.eventId) : undefined;

          return (
            <Card key={t.id} className="flex flex-col p-4 overflow-hidden">
              {t.cover && (
                <div className="relative -mx-4 -mt-4 mb-3 h-32 overflow-hidden">
                  <Image
                    src={t.cover}
                    alt={`${t.title} team cover`}
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
              )}
              <div className="flex items-center gap-3">
                <Avatar
                  name={initials(creator.name)}
                  src={creator.avatar}
                  color={colorFor(creator.name)}
                  size={42}
                />
                <div className="min-w-0">
                  <Link
                    href={`/profile/${creator.id}`}
                    className="block truncate text-sm font-bold text-navy hover:underline"
                  >
                    {creator.name}
                  </Link>
                  <p className="text-xs text-slate-500">Recruiting · {timeAgo(t.createdAt)}</p>
                </div>
                <div className="ml-auto">
                  {t.status === "open" ? (
                    <Badge tone="green">Open</Badge>
                  ) : (
                    <Badge tone="slate">Closed</Badge>
                  )}
                </div>
              </div>

              <h3 className="mt-3 font-bold text-navy">{t.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{t.description}</p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {t.skills.map((s) => (
                  <Badge key={s} tone="blue">
                    {s}
                  </Badge>
                ))}
              </div>

              {event && (
                <Link
                  href={`/events/${event.id}`}
                  className="mt-2 text-xs font-semibold text-brand hover:underline"
                >
                  For: {event.title} →
                </Link>
              )}

              <div className="mt-3">
                <div className="h-1.5 w-full rounded-full bg-slate-100">
                  <div
                    className="h-1.5 rounded-full bg-brand"
                    style={{ width: `${Math.min(100, (filled / t.positions) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Users className="h-3 w-3" /> {filled}/{t.positions} spots filled
                </p>
              </div>

              {isCreator ? (
                <details className="mt-4 border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer text-sm font-bold text-brand">
                    Manage applications ({apps.length} pending)
                  </summary>
                  <div className="mt-3 flex flex-col gap-2.5">
                    {apps.length === 0 && (
                      <p className="text-xs text-slate-400">No pending applications yet.</p>
                    )}
                    {apps.map((a) => {
                      const u = getUser(db, a.userId);
                      if (!u) return null;
                      return (
                        <div key={a.id} className="rounded-xl border border-slate-200 p-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              name={initials(u.name)}
                              src={u.avatar}
                              color={colorFor(u.name)}
                              size={32}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-navy">{u.name}</p>
                              <p className="text-[11px] text-slate-500">{u.grade}</p>
                            </div>
                            <ActionForm action={decideTeamApp}>
                              <input type="hidden" name="appId" value={a.id} />
                              <input type="hidden" name="decision" value="accept" />
                              <button className={cn(btnPrimary, "px-2.5 py-1 text-xs")}>Accept</button>
                            </ActionForm>
                            <ActionForm action={decideTeamApp}>
                              <input type="hidden" name="appId" value={a.id} />
                              <input type="hidden" name="decision" value="reject" />
                              <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>Reject</button>
                            </ActionForm>
                          </div>
                          {a.message && (
                            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                              “{a.message}”
                            </p>
                          )}
                        </div>
                      );
                    })}
                    {accepted.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs font-bold text-slate-500">Team:</span>
                        {accepted.map((a) => {
                          const u = getUser(db, a.userId);
                          if (!u) return null;
                          return (
                            <Link
                              key={a.id}
                              href={`/profile/${u.id}`}
                              className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700"
                            >
                              <Avatar
                                name={initials(u.name)}
                                src={u.avatar}
                                color={colorFor(u.name)}
                                size={18}
                              />{" "}
                              {u.name.split(" ")[0]}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </details>
              ) : myApp?.status === "accepted" ? (
                <Badge tone="green" className="mt-4">
                  ✓ You&apos;re in this team
                </Badge>
              ) : myApp?.status === "pending" ? (
                <Badge tone="amber" className="mt-4">
                  Application pending…
                </Badge>
              ) : myApp?.status === "rejected" || myApp?.status === "withdrawn" ? (
                <ActionForm action={applyTeam} className="mt-4">
                  <input type="hidden" name="teamId" value={t.id} />
                  <button className={cn(btnOutline, "w-full")}>Re-apply</button>
                </ActionForm>
              ) : filled >= t.positions ? (
                <Badge tone="slate" className="mt-4">
                  Team is full
                </Badge>
              ) : (
                <details className="mt-4 border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer list-none text-sm font-bold text-brand">
                    Apply to join →
                  </summary>
                  <ActionForm action={applyTeam} resetOnSuccess className="mt-3 flex flex-col gap-2">
                    <input type="hidden" name="teamId" value={t.id} />
                    <input
                      name="message"
                      maxLength={500}
                      placeholder="Why are you a fit? (optional)"
                      className={inputCls}
                    />
                    <button className={btnPrimary}>Submit application</button>
                  </ActionForm>
                </details>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
