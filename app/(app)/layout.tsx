import Link from "next/link";
import { Bell, GraduationCap, Search } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, unreadCount } from "@/lib/db";
import { colorFor, initials } from "@/lib/format";
import { Avatar, cn } from "@/components/ui";
import { Sidebar, BottomNav } from "@/components/nav";
import { MobileMenu } from "@/components/mobile-menu";
import { SettingsApplier } from "@/components/settings-applier";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const db = getDb();
  const me = await requireMe(db);
  const unread = unreadCount(db, me.user.id);

  const meVM = {
    id: me.user.id,
    name: me.user.name,
    grade: me.user.grade,
    color: colorFor(me.user.name),
    initials: initials(me.user.name),
    avatar: me.user.avatar,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <SettingsApplier />
      <div className="lg:pl-64">
        <Sidebar
          me={meVM}
          unread={unread}
          roleLabel={me.roles.map((r) => r.replace(/_/g, " ")).join(" · ")}
        />

        {/* Top header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-3 lg:px-8">
            <MobileMenu me={meVM} unread={unread} />

            <Link href="/home" className="flex items-center gap-2 lg:hidden">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-navy">
                <GraduationCap className="h-4 w-4" />
              </span>
              <span className="text-sm font-extrabold text-navy">Sorum</span>
            </Link>

            <form
              action="/search"
              method="get"
              role="search"
              className="flex-1 items-center gap-2 sm:flex lg:basis-auto lg:max-w-md"
            >
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  name="q"
                  placeholder="Search events, clubs, people…"
                  aria-label="Search Sorum"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-4 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </form>

            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/notifications"
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
                className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100"
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-0.5 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </Link>

              <form action="/switch" method="get" className="hidden items-center gap-1.5 md:flex">
                <select
                  name="id"
                  defaultValue={me.user.id}
                  className="max-w-[190px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 focus:outline-none"
                >
                  {db.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <button className="rounded-xl bg-brand px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700">
                  Switch
                </button>
              </form>

              <Link href={`/profile/${me.user.id}`}>
                <Avatar name={meVM.initials} src={meVM.avatar} color={meVM.color} size={36} ring />
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-28 lg:px-8 lg:pb-10">{children}</main>
        <BottomNav meId={me.user.id} meInitials={meVM.initials} meColor={meVM.color} meAvatar={meVM.avatar} />
      </div>
    </div>
  );
}
