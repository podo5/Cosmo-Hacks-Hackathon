"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Building2, GraduationCap, Menu, Settings, Shield, User, X } from "lucide-react";
import { Avatar, cn } from "./ui";
import { MAIN_NAV, SERVICE_NAV } from "./nav";

type Props = {
  me: { id: string; name: string; grade: string; color: string; initials: string; avatar?: string };
  unread: number;
};

/**
 * Mobile/tablet navigation. The desktop sidebar is hidden below lg, which used
 * to leave the campus services unreachable on a phone. This drawer exposes the
 * full navigation, including all five services.
 */
export function MobileMenu({ me, unread }: Props) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const linkCls = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
      pathname === href || (href !== "/home" && pathname.startsWith(href + "/"))
        ? "bg-blue-600/20 text-blue-100"
        : "text-slate-300 hover:bg-white/5 hover:text-white",
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="Sorum-mobile-menu"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && mounted
        ? createPortal(
            <div className="fixed inset-0 z-50 lg:hidden">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
              />
              <aside
                id="Sorum-mobile-menu"
                role="dialog"
                aria-modal="true"
                aria-label="Sorum navigation"
                className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-navy text-slate-200 shadow-2xl"
              >
                <div className="flex items-center gap-2.5 px-5 py-5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-navy">
                    <GraduationCap className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold leading-tight text-white">Sorum</span>
                    <span className="block text-[10px] text-slate-400">One School. One Community.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close navigation menu"
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="px-3 pb-2">
                  <p className="px-1.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Campus services
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SERVICE_NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center gap-2 rounded-xl border border-white/10 px-2.5 py-2 text-[11px] font-semibold transition",
                          pathname === item.href || pathname.startsWith(item.href + "/")
                            ? "border-blue-400/40 bg-blue-600/25 text-white"
                            : "bg-white/5 text-slate-200 hover:bg-white/10",
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0 text-blue-300" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mx-3 h-px shrink-0 bg-white/10" />

                <nav className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
                  {MAIN_NAV.map((item) => (
                    <Link key={item.href} href={item.href} className={linkCls(item.href)}>
                      <item.icon className="h-5 w-5 shrink-0" strokeWidth={2} />
                      {item.label}
                    </Link>
                  ))}

                  <div className="my-2 h-px bg-white/10" />

                  <Link href="/council" className={linkCls("/council")}>
                    <Building2 className="h-5 w-5 shrink-0" />
                    Council
                  </Link>
                  <Link href="/notifications" className={linkCls("/notifications")}>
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
                  <Link href="/settings" className={linkCls("/settings")}>
                    <Settings className="h-5 w-5 shrink-0" />
                    Settings
                  </Link>
                </nav>

                <div className="relative z-10 shrink-0 border-t border-white/10 bg-navy p-4">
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
                  <div className="mt-2 flex items-center gap-2 px-3 py-1 text-[10px] text-slate-400">
                    <Shield className="h-3.5 w-3.5 text-blue-400" />
                    <span>Student Council · Together for a better campus</span>
                  </div>
                </div>
              </aside>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
