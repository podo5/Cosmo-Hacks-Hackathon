"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Home,
  Megaphone,
  MessageCircle,
  MessageSquare,
  SearchX,
  Settings,
  Shield,
  User,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { cn, Avatar } from "./ui";

export const MAIN_NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/communities", label: "Communities", icon: Users },
  { href: "/events", label: "Events", icon: Compass },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/teams", label: "Teams", icon: Handshake },
  { href: "/saved", label: "Saved", icon: Bookmark },
];

export const SERVICE_NAV = [
  { href: "/canteen", label: "SmartCanteen", icon: UtensilsCrossed },
  { href: "/feedback", label: "FeedbackHub", icon: Megaphone },
  { href: "/volunteer", label: "VolunteerHub", icon: HeartHandshake },
  { href: "/lost-found", label: "Lost & Found", icon: SearchX },
  { href: "/knowledge", label: "Knowledge Exchange", icon: BookOpen },
  { href: "/help", label: "Help", icon: MessageCircle },
];

const MAIN = MAIN_NAV;

const SERVICES = SERVICE_NAV;

const MOBILE = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/communities", label: "Clubs", icon: Users },
  { href: "/teams", label: "Teams", icon: Handshake },
  { href: "/messages", label: "Chats", icon: MessageSquare },
  { href: "/events", label: "Events", icon: Compass },
];

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home";
  return pathname === href || pathname.startsWith(href + "/");
}

const itemCls = (active: boolean) =>
  cn(
    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
    active ? "bg-blue-600/20 text-blue-100" : "text-slate-300 hover:bg-white/5 hover:text-white",
  );

export function Sidebar({
  me,
  unread,
}: {
  me: {
    id: string;
    name: string;
    grade: string;
    color: string;
    initials: string;
    avatar?: string;
  };
  unread: number;
  roleLabel: string;
}) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy text-slate-200 lg:flex">
      {/* Brand */}
      <div className="px-5 py-6">
        <Link href="/home" className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand text-navy shadow-lg shadow-blue-900/30">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-sm font-extrabold leading-tight text-white">Sorum</span>
            <span className="block text-[10px] font-medium text-slate-400">One School. One Community.</span>
          </div>
        </Link>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-4">
        {MAIN.map((item) => (
          <Link key={item.href} href={item.href} className={itemCls(isActive(pathname, item.href))}>
            <item.icon className="h-5 w-5 shrink-0" strokeWidth={2} />
            {item.label}
          </Link>
        ))}

        <div className="my-2 h-px bg-white/10" />

        <Link href="/council" className={itemCls(pathname.startsWith("/council"))}>
          <Building2 className="h-5 w-5 shrink-0" />
          Council
        </Link>
        <Link href="/notifications" className={itemCls(pathname === "/notifications")}>
          <span className="flex flex-1 items-center gap-3">
            <Bell className="h-5 w-5 shrink-0" />
            Notifications
          </span>
          {unread > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
              {unread}
            </span>
          )}
        </Link>
        <Link href="/settings" className={itemCls(pathname === "/settings")}>
          <Settings className="h-5 w-5 shrink-0" />
          Settings
        </Link>

        <p className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Services
        </p>
        {SERVICES.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <item.icon className="h-4.5 w-4.5 h-[18px] w-[18px] shrink-0" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <Link
          href={`/profile/${me.id}`}
          className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 transition hover:bg-white/10"
        >
          <Avatar name={me.initials} src={me.avatar} color={me.color} size={34} />
          <div className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-white">{me.name}</span>
            <span className="block truncate text-[10px] text-slate-400">{me.grade}</span>
          </div>
          <User className="h-4 w-4 text-slate-400" />
        </Link>
        <div className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-[10px] text-slate-400">
          <Shield className="h-3.5 w-3.5 text-blue-400" />
          <span>Student Council · Together for a better campus</span>
        </div>
        <Link
          href="/switch?id=logout"
          className="mt-1 block rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          Sign out
        </Link>
      </div>
    </aside>
  );
}

export function BottomNav({
  meId,
  meInitials,
  meColor,
  meAvatar,
}: {
  meId: string;
  meInitials: string;
  meColor: string;
  meAvatar?: string;
}) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {MOBILE.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <BottomLink key={item.href} href={item.href} label={item.label} active={active} icon={item.icon} />
        );
      })}
      <BottomLink
        href={`/profile/${meId}`}
        label="Profile"
        active={pathname.startsWith("/profile/")}
        avatar={<Avatar name={meInitials} src={meAvatar} color={meColor} size={22} />}
      />
    </nav>
  );
}

function BottomLink({
  href,
  label,
  active,
  icon: Icon,
  avatar,
}: {
  href: string;
  label: string;
  active: boolean;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  avatar?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex flex-1 flex-col items-center gap-0.5 py-2"
      aria-current={active ? "page" : undefined}
    >
      {avatar ??
        (Icon ? (
          <Icon
            className={cn("h-5 w-5", active ? "text-brand" : "text-slate-400")}
            strokeWidth={active ? 2.4 : 2}
          />
        ) : null)}
      <span className={cn("text-[10px] font-semibold", active ? "text-brand" : "text-slate-400")}>
        {label}
      </span>
    </Link>
  );
}
