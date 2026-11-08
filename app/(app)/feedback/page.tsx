import Link from "next/link";
import { ArrowBigUp, MessageSquareWarning, ShieldCheck } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  btnOutline,
  btnPrimary,
  cn,
  inputCls,
  selectCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createFeedback, deleteFeedback, reviewFeedback, upvoteFeedback } from "@/lib/actions";
import type { FeedbackCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string }> };

const CATEGORIES: { key: FeedbackCategory; label: string; emoji: string }[] = [
  { key: "canteen", label: "Canteen", emoji: "🍽️" },
  { key: "facilities", label: "Facilities", emoji: "🏫" },
  { key: "academics", label: "Academics", emoji: "📚" },
  { key: "transport", label: "Transport", emoji: "🚌" },
  { key: "safety", label: "Safety", emoji: "🛡️" },
  { key: "other", label: "Other", emoji: "💬" },
];

const STATUS_TONE = {
  open: "amber",
  reviewing: "blue",
  resolved: "green",
} as const;

const STATUS_LABEL = {
  open: "Open",
  reviewing: "Under review",
  resolved: "Resolved",
} as const;

export default async function FeedbackPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { tab = "all" } = await searchParams;

  const all = [...(db.feedback || [])].sort(
    (a, b) => b.upvotes.length - a.upvotes.length || b.createdAt - a.createdAt,
  );
  const items =
    tab === "mine"
      ? all.filter((f) => f.userId === me.user.id)
      : tab === "open"
        ? all.filter((f) => f.status !== "resolved")
        : all;

  const myCount = all.filter((f) => f.userId === me.user.id).length;
  const resolved = all.filter((f) => f.status === "resolved").length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <MessageSquareWarning className="h-6 w-6 text-brand" /> FeedbackHub
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Raise an issue, support a classmate&apos;s idea and follow the council&apos;s response.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="blue">{all.length} posts</Badge>
          <Badge tone="green">{resolved} resolved</Badge>
          <Badge tone="slate">{myCount} mine</Badge>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 space-y-3 lg:order-1">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "All feedback" },
              { key: "open", label: "Needs attention" },
              { key: "mine", label: "My feedback" },
            ].map((t) => (
              <Link
                key={t.key}
                href={`/feedback?tab=${t.key}`}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  tab === t.key
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {t.label}
              </Link>
            ))}
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={MessageSquareWarning}
              title="Nothing here yet"
              body="Be the first to raise something that would make campus life better."
            />
          ) : (
            items.map((f) => {
              const author = getUser(db, f.userId);
              const cat = CATEGORIES.find((c) => c.key === f.category) ?? CATEGORIES[5];
              const voted = f.upvotes.includes(me.user.id);
              const mine = f.userId === me.user.id;
              return (
                <Card key={f.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-lg">
                      {cat.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="slate">{cat.label}</Badge>
                        <Badge tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Badge>
                      </div>
                      <h2 className="mt-1.5 font-bold text-navy">{f.title}</h2>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                        {f.body}
                      </p>
                      <p className="mt-2 text-[11px] text-slate-400">
                        {f.anonymous ? (
                          <span className="font-semibold text-slate-500">Anonymous student</span>
                        ) : author ? (
                          <Link
                            href={`/profile/${author.id}`}
                            className="font-semibold text-navy hover:underline"
                          >
                            {author.name}
                          </Link>
                        ) : (
                          "A student"
                        )}{" "}
                        · {timeAgo(f.createdAt)}
                      </p>

                      {f.response && (
                        <div className="mt-2.5 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                          <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" /> Council response
                          </p>
                          <p className="mt-1 text-sm text-emerald-900">{f.response}</p>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <ActionForm action={upvoteFeedback} hideError>
                          <input type="hidden" name="id" value={f.id} />
                          <button
                            aria-pressed={voted}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition",
                              voted
                                ? "border-blue-300 bg-blue-50 text-brand"
                                : "border-slate-200 text-slate-600 hover:bg-slate-50",
                            )}
                          >
                            <ArrowBigUp className={cn("h-4 w-4", voted && "fill-blue-500 text-blue-500")} />
                            {f.upvotes.length}
                          </button>
                        </ActionForm>
                        {mine && f.status === "open" && (
                          <ActionForm action={deleteFeedback} hideError>
                            <input type="hidden" name="id" value={f.id} />
                            <button className="text-[11px] font-semibold text-slate-400 hover:text-rose-600">
                              Delete
                            </button>
                          </ActionForm>
                        )}
                      </div>

                      {me.council && f.status !== "resolved" && (
                        <details className="mt-3 border-t border-slate-100 pt-3">
                          <summary className="cursor-pointer text-xs font-bold text-brand">
                            Council review
                          </summary>
                          <ActionForm
                            action={reviewFeedback}
                            resetOnSuccess
                            className="mt-2 flex flex-col gap-2"
                          >
                            <input type="hidden" name="id" value={f.id} />
                            <select
                              name="status"
                              defaultValue="reviewing"
                              className={cn(selectCls, "text-xs")}
                            >
                              <option value="reviewing">Mark under review</option>
                              <option value="resolved">Mark resolved</option>
                              <option value="open">Re-open</option>
                            </select>
                            <input
                              name="response"
                              maxLength={300}
                              placeholder="Short response for the student…"
                              className={cn(inputCls, "text-xs")}
                            />
                            <button className={cn(btnPrimary, "self-start px-3 py-1.5 text-xs")}>
                              Save response
                            </button>
                          </ActionForm>
                        </details>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <aside className="order-1 lg:order-2">
          <Card className="p-4 lg:sticky lg:top-20">
            <SectionTitle>Share feedback</SectionTitle>
            <ActionForm action={createFeedback} resetOnSuccess className="flex flex-col gap-2.5">
              <select name="category" defaultValue="facilities" className={cn(selectCls, "text-xs")}>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
              <input
                name="title"
                maxLength={120}
                placeholder="Short title"
                className={cn(inputCls, "text-sm")}
                required
              />
              <textarea
                name="body"
                rows={4}
                maxLength={1500}
                placeholder="What happened? What would help?"
                className={cn(inputCls, "resize-none text-sm")}
                required
              />
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" name="anonymous" className="h-3.5 w-3.5 accent-blue-600" />
                Post anonymously
              </label>
              <button className={cn(btnPrimary, "w-full")}>Submit feedback</button>
              <p className="text-[10px] leading-relaxed text-slate-400">
                Anonymous posts still reach the council, but your name is not shown on the board.
              </p>
            </ActionForm>
          </Card>

          <Card className="mt-3 p-4">
            <p className="text-xs font-bold text-navy">How it works</p>
            <ol className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500">
              <li>1. Post an issue or idea.</li>
              <li>2. Upvote the ones you care about.</li>
              <li>3. The council reviews and replies.</li>
              <li>4. Resolved items stay on the board for transparency.</li>
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}
