import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/ui";

export { cn };

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-40";
export const btnOutline =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-100";
export const btnTeal =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110";
export const inputCls =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400";
export const selectCls = inputCls + " pr-8";

const badgeTones: Record<string, string> = {
  slate: "bg-slate-100 text-slate-600",
  blue: "bg-blue-50 text-blue-700",
  navy: "bg-[#172B50]/10 text-[#172B50]",
  teal: "bg-teal-50 text-teal-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-rose-50 text-rose-600",
};

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof badgeTones;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function VerifiedTag({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold",
        dark ? "text-teal-200" : "text-teal-500",
      )}
    >
      <ShieldCheck className="h-4 w-4" />
      Verified
    </span>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-slate-200/70 bg-white shadow-sm", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-base font-bold text-navy">{children}</h2>
      {right}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-slate-300" />
      <p className="font-semibold text-slate-600">{title}</p>
      {body ? <p className="max-w-sm text-sm text-slate-400">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-xl font-extrabold text-navy">{value}</div>
        <div className="text-xs font-medium text-slate-500">{label}</div>
      </div>
    </Card>
  );
}

export function Tabs({
  base,
  current,
  tabs,
}: {
  base: string;
  current: string;
  tabs: { key: string; label: string }[];
}) {
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={`${base}?tab=${t.key}`}
          scroll={false}
          className={cn(
            "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition",
            current === t.key
              ? "border-brand text-brand"
              : "border-transparent text-slate-500 hover:text-slate-700",
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function Avatar({
  name,
  emoji,
  src,
  color,
  size = 40,
  ring = false,
}: {
  name?: string;
  emoji?: string;
  /** Uploaded profile photo. Rendered as a cover image inside the avatar. */
  src?: string;
  color: string;
  size?: number;
  ring?: boolean;
}) {
  return (
    <div
      style={{ width: size, height: size, fontSize: size / 3 }}
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-white",
        color,
        ring && "ring-2 ring-white",
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name ? `${name}'s profile photo` : "Profile photo"}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : emoji ? (
        <span style={{ fontSize: size / 2.4 }}>{emoji}</span>
      ) : (
        name
      )}
    </div>
  );
}
