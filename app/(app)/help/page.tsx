import Link from "next/link";
import { BookOpen, HeartHandshake, Megaphone, MessageCircle, SearchX, UtensilsCrossed } from "lucide-react";
import Chatbot from "@/components/chatbot";
import { Card } from "@/components/ui";

const TOPICS = [
  {
    href: "/canteen",
    icon: UtensilsCrossed,
    title: "SmartCanteen",
    body: "Pre-order food, pick a slot and show your QR ticket at the counter.",
  },
  {
    href: "/feedback",
    icon: Megaphone,
    title: "FeedbackHub",
    body: "Post issues or ideas, upvote them, and follow the council's response.",
  },
  {
    href: "/volunteer",
    icon: HeartHandshake,
    title: "VolunteerHub",
    body: "Find service shifts and collect verified volunteer hours.",
  },
  {
    href: "/lost-found",
    icon: SearchX,
    title: "Lost & Found",
    body: "Report lost items or hand in things you find, with photos.",
  },
  {
    href: "/knowledge",
    icon: BookOpen,
    title: "Knowledge Exchange",
    body: "Share and discover notes, solved papers, practice questions and textbooks.",
  },
  {
    href: "/messages",
    icon: MessageCircle,
    title: "Chats",
    body: "Private messages with photos, files and voice notes.",
  },
];

export default function ChatbotPage() {
  return (
    <div className="mx-auto w-full max-w-2xl">
      <h1 className="text-2xl font-extrabold text-navy">Sorum Assistant</h1>
      <p className="mt-1 text-sm text-slate-500">
        Ask about any part of the app, or jump straight to a service below.
      </p>

      <Card className="mt-5 overflow-hidden">
        <Chatbot />
      </Card>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {TOPICS.map((topic) => (
          <Link key={topic.href} href={topic.href} className="group">
            <Card className="flex h-full items-start gap-3 p-4 transition group-hover:border-blue-300 group-hover:shadow-md">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand">
                <topic.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-navy">{topic.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{topic.body}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
