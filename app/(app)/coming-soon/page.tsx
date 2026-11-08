import Link from "next/link";
import { BookOpen, Car, HeartHandshake, Megaphone, RefreshCcw, SearchX, UtensilsCrossed } from "lucide-react";
import { Badge, Card, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

const LIVE = [
  {
    icon: UtensilsCrossed,
    name: "SmartCanteen",
    href: "/canteen",
    body: "Pre-order from today's menu, pick a pickup slot and show a QR ticket at the counter.",
    tone: "green" as const,
    status: "Live",
  },
  {
    icon: Megaphone,
    name: "FeedbackHub",
    href: "/feedback",
    body: "Post issues or ideas, upvote classmates' feedback and track the council's response.",
    tone: "green" as const,
    status: "Live",
  },
  {
    icon: HeartHandshake,
    name: "VolunteerHub",
    href: "/volunteer",
    body: "Find service opportunities, sign up for shifts and build a verified hours record.",
    tone: "green" as const,
    status: "Live",
  },
  {
    icon: SearchX,
    name: "Lost & Found",
    href: "/lost-found",
    body: "Report lost items or hand in things you find, with photos and a direct message link.",
    tone: "green" as const,
    status: "Live",
  },
  {
    icon: BookOpen,
    name: "Knowledge Exchange",
    href: "/knowledge",
    body: "Share study notes, solved papers, practice questions and textbooks with students across grades.",
    tone: "green" as const,
    status: "Live",
  },
];

const ROADMAP = [
  {
    icon: Car,
    name: "Transport announcements",
    body: "Route delay notices and parent-linked bus updates.",
  },
  {
    icon: RefreshCcw,
    name: "Digital certificates",
    body: "Verified participation records exported as PDF certificates.",
  },
];

export default function ComingSoonPage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <h1 className="text-2xl font-extrabold text-navy">Campus services</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">
        Five campus services are now live alongside the core feed, communities, events and messaging.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {LIVE.map((m) => (
          <Link key={m.name} href={m.href} className="group">
            <Card className="h-full p-5 transition group-hover:border-blue-300 group-hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <m.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold text-navy">{m.name}</p>
                  <Badge tone={m.tone} className="mt-0.5">
                    {m.status}
                  </Badge>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{m.body}</p>
              <p className="mt-2 text-xs font-bold text-brand">Open service →</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-6 p-5">
        <SectionTitle>Still on the roadmap</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROADMAP.map((m) => (
            <div key={m.name} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500">
                <m.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-navy">{m.name}</p>
                <p className="text-xs text-slate-500">{m.body}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-6 flex justify-center pb-4">
        <Link href="/home" className="text-sm font-bold text-brand hover:underline">
          ← Back to campus feed
        </Link>
      </div>
    </div>
  );
}
