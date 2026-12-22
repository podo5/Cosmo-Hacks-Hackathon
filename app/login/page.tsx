import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, CheckCircle2, GraduationCap, Laptop, Megaphone, Trophy, Users } from "lucide-react";
import { getCurrentUserId } from "../../lib/auth";
import { getDb, getUser, rolesOf } from "../../lib/db";
import { colorFor, initials } from "../../lib/format";
import { Avatar, Badge, Card, cn } from "../../components/ui";

export default async function Login() {
  const uid = await getCurrentUserId();
  if (uid && getUser(getDb(), uid)) redirect("/home");
  const db = getDb();

  const personas = [
    { id: "u_ben", tag: "Start the main demo here", tone: "green" as const },
    { id: "u_alice", tag: "Rich profile · club member" },
    { id: "u_maya", tag: "Robotics Club President" },
    { id: "u_omar", tag: "Football Captain" },
    { id: "u_sarah", tag: "Council President · Debate leader" },
    { id: "u_daniel", tag: "Council — Sports dept" },
    { id: "u_leo", tag: "Green Campus leader · applied to Robotics" },
    { id: "u_nia", tag: "Maths Circle President" },
    { id: "u_zara", tag: "Drama Club Director" },
    { id: "u_patel", tag: "Teacher Coordinator" },
    { id: "u_principal", tag: "Principal — full oversight" },
  ];

  const roleLabel = (id: string) => {
    const roles = rolesOf(db, id);
    return roles.map((r) => r.replace(/_/g, " ")).join(" · ") || "student";
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Brand panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-navy px-8 py-10 text-white lg:w-[46%] lg:px-14 lg:py-14">
        <div className="pointer-events-none absolute -right-24 top-16 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 bottom-10 h-56 w-56 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 backdrop-blur">
              <GraduationCap className="h-7 w-7" />
            </span>
            <div>
              <p className="text-2xl font-extrabold tracking-tight">Sorum</p>
              <p className="text-sm text-white/60">Connect · Participate · Belong</p>
            </div>
          </div>
          <h1 className="mt-10 max-w-md text-3xl font-extrabold leading-snug lg:text-4xl">
            A modern, school-powered social platform for events, clubs, and campus life.
          </h1>
          <div className="mt-8 grid max-w-md gap-3 text-sm text-white/80">
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 text-teal-300" /> Clubs, communities & recruitment
            </div>
            <div className="flex items-center gap-3">
              <CalendarDays className="h-4 w-4 text-teal-300" /> Event discovery & registration
            </div>
            <div className="flex items-center gap-3">
              <Trophy className="h-4 w-4 text-teal-300" /> Profiles, achievements & teams
            </div>
            <div className="flex items-center gap-3">
              <Laptop className="h-4 w-4 text-teal-300" /> TeamFinder & hackathon collabs
            </div>
            <div className="flex items-center gap-3">
              <Megaphone className="h-4 w-4 text-teal-300" /> Council operations & oversight
            </div>
          </div>
        </div>
        <p className="relative mt-10 text-lg font-bold text-white/90 underline decoration-amber-400 decoration-2 underline-offset-4">
          One School. One Community.
        </p>
      </div>

      {/* Persona picker */}
      <div className="flex flex-1 items-start justify-center overflow-y-auto px-4 py-10 lg:py-14">
        <div className="w-full max-w-xl">
          <h2 className="text-xl font-extrabold text-navy">Choose a demo persona</h2>
          <p className="mt-1 text-sm text-slate-500">
            This demo uses role selection instead of passwords. Every persona sees the same school through
            different permissions.
          </p>

          <Card className="mt-5 border-amber-200 bg-amber-50/60 p-4">
            <p className="text-sm font-bold text-amber-800">Suggested demo path</p>
            <ol className="mt-2 space-y-1 text-sm text-amber-700">
              <li>
                1. Sign in as <b>Ben Okafor</b> → join the Robotics Club
              </li>
              <li>
                2. Switch to <b>Maya</b> (club president) → approve Ben
              </li>
              <li>3. Ben registers for the hackathon · Maya posts an event update</li>
              <li>4. Back as Ben → see it all in the feed & notifications</li>
              <li>
                5. Sign in as <b>Sarah</b> (council) → review suggestions, publish announcements
              </li>
            </ol>
          </Card>

          <div className="mt-5 grid gap-2.5">
            {personas.map((p) => {
              const u = getUser(db, p.id);
              if (!u) return null;
              const roles = rolesOf(db, u.id);
              return (
                <Link
                  key={u.id}
                  href={`/switch?id=${u.id}`}
                  prefetch={false}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl border bg-white p-3.5 transition hover:border-blue-300 hover:shadow-md",
                    p.id === "u_ben" ? "border-emerald-300 ring-1 ring-emerald-200" : "border-slate-200",
                  )}
                >
                  <Avatar name={initials(u.name)} src={u.avatar} color={colorFor(u.name)} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-navy">{u.name}</span>
                      {p.id === "u_ben" && (
                        <Badge tone="green">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Recommended
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">{u.grade}</p>
                  </div>
                  <div className="hidden max-w-[200px] flex-wrap justify-end gap-1 sm:flex">
                    {roles.slice(0, 2).map((r) => (
                      <Badge
                        key={r}
                        tone={
                          r === "principal"
                            ? "navy"
                            : r.startsWith("council")
                              ? "blue"
                              : r === "organisation_leader"
                                ? "amber"
                                : "slate"
                        }
                      >
                        {r.replace(/_/g, " ")}
                      </Badge>
                    ))}
                  </div>
                  <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand">
                    →
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            School: {db.school.name} — all data in this demo is fictional seed data.
          </p>
        </div>
      </div>
    </div>
  );
}
