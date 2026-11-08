import Link from "next/link";
import { ArrowLeft, CheckCircle2, GraduationCap, MessageSquarePlus, Send } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, SectionTitle, btnPrimary, cn, inputCls, selectCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createResourceRequest, fulfillResourceRequestForm } from "@/lib/actions";

export const dynamic = "force-dynamic";

const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "Computer Science",
  "History",
  "Geography",
  "Economics",
  "Other",
];

const GRADES = ["Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12"];

export default async function ResourceRequestsPage() {
  const db = getDb();
  const me = await requireMe(db);

  const requests = [...(db.resourceRequests || [])].sort((a, b) => b.createdAt - a.createdAt);
  const open = requests.filter((r) => !r.fulfilled);
  const fulfilled = requests.filter((r) => r.fulfilled);

  return (
    <div className="space-y-5">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Knowledge Exchange
      </Link>

      <header>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
          <GraduationCap className="h-6 w-6 text-brand" /> Ask a Senior
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Request a resource from students in higher grades, or help a junior by fulfilling a request.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 space-y-4 lg:order-1">
          <Card className="p-4">
            <SectionTitle right={<Badge tone="amber">{open.length} open</Badge>}>Open requests</SectionTitle>
            {open.length === 0 ? (
              <EmptyState
                icon={MessageSquarePlus}
                title="No open requests"
                body="When someone needs a resource, their request will appear here."
              />
            ) : (
              <div className="space-y-3">
                {open.map((request) => {
                  const requester = getUser(db, request.userId);
                  const mine = request.userId === me.user.id;
                  return (
                    <div key={request.id} className="rounded-xl border border-slate-200 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-navy">{request.title}</p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">
                            {request.description}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <Badge tone="slate">{request.subject}</Badge>
                            <Badge tone="slate">{request.grade}</Badge>
                          </div>
                        </div>
                        <Badge tone="amber">Open</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                        {requester && (
                          <p className="min-w-0 flex-1 truncate text-[11px] text-slate-400">
                            Asked by{" "}
                            <Link
                              href={`/profile/${requester.id}`}
                              className="font-semibold text-navy hover:underline"
                            >
                              {requester.name}
                            </Link>{" "}
                            · {timeAgo(request.createdAt)}
                          </p>
                        )}
                        {!mine && (
                          <form action={fulfillResourceRequestForm}>
                            <input type="hidden" name="id" value={request.id} />
                            <button className={cn(btnPrimary, "px-2.5 py-1 text-[11px]")}>
                              <CheckCircle2 className="mr-1 inline h-3 w-3" /> I shared this
                            </button>
                          </form>
                        )}
                        <Link
                          href={`/knowledge/upload`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-blue-50"
                        >
                          Upload resource
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {fulfilled.length > 0 && (
            <Card className="p-4">
              <SectionTitle right={<Badge tone="green">{fulfilled.length} fulfilled</Badge>}>
                Recently fulfilled
              </SectionTitle>
              <div className="space-y-2">
                {fulfilled.slice(0, 8).map((request) => {
                  const helper = request.fulfilledBy ? getUser(db, request.fulfilledBy) : undefined;
                  return (
                    <div key={request.id} className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-semibold text-navy">{request.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {request.subject} · {request.grade}
                          {helper && (
                            <>
                              {" · "}helped by{" "}
                              <Link
                                href={`/profile/${helper.id}`}
                                className="font-semibold text-navy hover:underline"
                              >
                                {helper.name}
                              </Link>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        <aside className="order-1 lg:order-2 lg:sticky lg:top-20 lg:self-start">
          <Card className="p-4">
            <SectionTitle>Ask for a resource</SectionTitle>
            <ActionForm action={createResourceRequest} resetOnSuccess className="flex flex-col gap-2.5">
              <input
                name="title"
                maxLength={120}
                placeholder="What do you need?"
                className={cn(inputCls, "text-sm")}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  name="subject"
                  defaultValue="Mathematics"
                  className={cn(selectCls, "text-xs")}
                  required
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select name="grade" defaultValue={me.user.grade} className={cn(selectCls, "text-xs")}>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                placeholder="Describe the resource — chapter, exam type, anything helpful."
                className={cn(inputCls, "resize-none text-sm")}
                required
              />
              <button className={cn(btnPrimary, "w-full")}>
                <Send className="h-4 w-4" /> Post request
              </button>
            </ActionForm>
          </Card>

          <Card className="mt-4 p-4">
            <SectionTitle>Guidelines</SectionTitle>
            <ul className="list-disc space-y-1.5 pl-4 text-[12px] leading-relaxed text-slate-600">
              <li>Be specific about the chapter and subject.</li>
              <li>Only ask for previously completed or released material.</li>
              <li>Say thank you — someone is taking time to help you.</li>
              <li>Mark a request fulfilled once you have what you need.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
