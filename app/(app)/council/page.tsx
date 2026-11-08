import Link from "next/link";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Inbox,
  Megaphone,
  Shield,
  Users,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser, isCouncilLevel, isPrincipal, rolesOf } from "@/lib/db";
import { colorFor, initials, timeAgo } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  Stat,
  btnOutline,
  btnPrimary,
  btnTeal,
  cn,
  inputCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import {
  advanceTask,
  resolveReport,
  reviewSuggestion,
  submitSuggestion,
  createPost,
  resolveResourceReportForm,
} from "@/lib/actions";
import { REPORT_REASON_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

const DEPTS = [
  "Cultural",
  "Sports",
  "Technology",
  "Academics",
  "Community Service",
  "Student Welfare",
  "Events & Logistics",
  "Canteen",
];

const STATUS_TONE: Record<string, "slate" | "blue" | "green" | "amber" | "red" | "navy"> = {
  submitted: "slate",
  under_review: "amber",
  approved: "green",
  forwarded_to_principal: "navy",
  rejected: "red",
  implemented: "green",
  resolved: "green",
};

export default async function CouncilPage() {
  const db = getDb();
  const me = await requireMe(db);
  const council = isCouncilLevel(db, me.user.id);
  const principal = isPrincipal(db, me.user.id);

  /* ---------- public / non-council view ---------- */
  if (!council) {
    const mySugs = db.suggestions
      .filter((s) => s.userId === me.user.id && s.kind === "suggestion")
      .sort((a, b) => b.createdAt - a.createdAt);
    return (
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy text-white">
            <Building2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-navy">Student Council</h1>
            <p className="text-sm text-slate-500">Send suggestions to the council and track their status.</p>
          </div>
        </div>

        <Card className="mt-5 p-5">
          <SectionTitle>Submit a suggestion</SectionTitle>
          <ActionForm action={submitSuggestion} resetOnSuccess className="grid gap-2.5">
            <input
              name="title"
              maxLength={120}
              placeholder="Title (e.g. More study tables in the library)"
              className={inputCls}
              required
            />
            <textarea
              name="body"
              rows={3}
              maxLength={2000}
              placeholder="Explain your idea and why it would help the school…"
              className={inputCls + " resize-none"}
              required
            />
            <div className="flex justify-end">
              <button className={btnPrimary}>Send to council</button>
            </div>
          </ActionForm>
        </Card>

        <Card className="mt-5 p-5">
          <SectionTitle>Your suggestions</SectionTitle>
          {mySugs.length === 0 ? (
            <p className="text-sm text-slate-400">You haven&apos;t submitted any suggestions yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {mySugs.map((s) => (
                <div key={s.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-navy">{s.title}</p>
                    <Badge tone={STATUS_TONE[s.status] ?? "slate"}>{s.status.replace(/_/g, " ")}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Submitted {timeAgo(s.createdAt)}</p>
                  {s.response && (
                    <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                      Council: “{s.response}”
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    );
  }

  /* ---------- council dashboard ---------- */
  const sugs = db.suggestions
    .filter(
      (s) =>
        s.kind === "suggestion" && ["submitted", "under_review", "forwarded_to_principal"].includes(s.status),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
  const reports = db.suggestions.filter((s) => s.kind === "report" && s.status !== "resolved");
  const resourceReports = (db.resourceReports || [])
    .filter((r) => r.status === "open")
    .sort((a, b) => b.createdAt - a.createdAt);
  const done = db.suggestions.filter((s) => ["approved", "implemented"].includes(s.status)).slice(0, 4);
  const tasks = db.tasks;
  const audit = db.suggestions
    .filter((s) => s.reviewedBy && s.reviewedAt)
    .sort((a, b) => (b.reviewedAt ?? 0) - (a.reviewedAt ?? 0))
    .slice(0, 8);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy text-white">
            <Building2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-navy">Council Dashboard</h1>
            <p className="text-sm text-slate-500">
              {db.school.name} Student Council ·{" "}
              {rolesOf(db, me.user.id).includes("council_president") ? "President" : "Member"} workspace
            </p>
          </div>
        </div>
        {principal && (
          <Badge tone="navy">
            <Shield className="h-3.5 w-3.5" /> Principal oversight
          </Badge>
        )}
      </div>

      {/* Stats */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={CalendarDays}
          label="Upcoming events"
          value={db.events.filter((e) => e.status === "open").length}
        />
        <Stat icon={Users} label="Organisations" value={db.orgs.length} />
        <Stat
          icon={Inbox}
          label="Pending decisions"
          value={sugs.length + reports.length + resourceReports.length}
        />
        <Stat icon={Users} label="Students on platform" value={db.users.length} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 flex flex-col gap-5">
          {/* Approvals */}
          <Card className="p-5">
            <SectionTitle right={<Badge tone="amber">{sugs.length} awaiting review</Badge>}>
              Suggestions review
            </SectionTitle>
            {sugs.length === 0 && (
              <p className="text-sm text-slate-400">No pending suggestions. Great work!</p>
            )}
            <div className="flex flex-col gap-3">
              {sugs.map((s) => {
                const u = getUser(db, s.userId);
                if (!u) return null;
                return (
                  <div key={s.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                        {initials(u.name)}
                      </div>
                      <p className="text-sm font-bold text-navy">{s.title}</p>
                      <Badge tone={STATUS_TONE[s.status] ?? "slate"}>{s.status.replace(/_/g, " ")}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{s.body}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      By{" "}
                      <Link href={`/profile/${u.id}`} className="text-navy hover:underline">
                        {u.name}
                      </Link>{" "}
                      · {timeAgo(s.createdAt)}
                    </p>

                    {(s.status === "forwarded_to_principal" ? principal : true) ? (
                      <ActionForm action={reviewSuggestion} className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          name="response"
                          maxLength={300}
                          placeholder={
                            s.status === "forwarded_to_principal"
                              ? "Principal's note…"
                              : "Response for the student (optional)…"
                          }
                          className={inputCls}
                        />
                        <input type="hidden" name="id" value={s.id} />
                        <div className="flex gap-2">
                          {s.status !== "forwarded_to_principal" && (
                            <>
                              <button
                                name="decision"
                                value="approve"
                                className={cn(btnPrimary, "px-3 py-2 text-xs whitespace-nowrap")}
                              >
                                Approve
                              </button>
                              <button
                                name="decision"
                                value="forward"
                                className={cn(btnTeal, "px-3 py-2 text-xs whitespace-nowrap")}
                              >
                                Forward to principal
                              </button>
                              <button
                                name="decision"
                                value="reject"
                                className={cn(btnOutline, "px-3 py-2 text-xs whitespace-nowrap")}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {s.status === "forwarded_to_principal" && principal && (
                            <button
                              name="decision"
                              value="approve"
                              className={cn(btnPrimary, "px-3 py-2 text-xs whitespace-nowrap")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve as principal
                            </button>
                          )}
                        </div>
                      </ActionForm>
                    ) : (
                      <p className="mt-2 text-xs font-semibold text-slate-500">
                        Awaiting principal oversight.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {principal && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Recent decisions
                </p>
                <div className="flex flex-col gap-2">
                  {done.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span className="flex-1 text-slate-600">{s.title}</span>
                      <Badge tone={STATUS_TONE[s.status] ?? "slate"}>{s.status}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Content reports */}
          <Card className="p-5">
            <SectionTitle
              right={<Badge tone={reports.length ? "red" : "slate"}>{reports.length} open</Badge>}
            >
              Content reports
            </SectionTitle>
            {reports.length === 0 ? (
              <p className="text-sm text-slate-400">No open content reports — the feed is healthy.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {reports.map((r) => {
                  const u = getUser(db, r.userId);
                  if (!u) return null;
                  return (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-navy">🚩 {r.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Reported by{" "}
                          <Link href={`/profile/${u.id}`} className="text-navy hover:underline">
                            {u.name}
                          </Link>{" "}
                          · {timeAgo(r.createdAt)}
                        </p>
                      </div>
                      <ActionForm action={resolveReport}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>Resolve</button>
                      </ActionForm>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Knowledge Exchange resource reports */}
          <Card className="p-5">
            <SectionTitle
              right={
                <Badge tone={resourceReports.length ? "red" : "slate"}>{resourceReports.length} open</Badge>
              }
            >
              Knowledge Exchange reports
            </SectionTitle>
            {resourceReports.length === 0 ? (
              <p className="text-sm text-slate-400">
                No open resource reports. Shared notes and papers are healthy.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {resourceReports.map((report) => {
                  const resource = (db.resources || []).find((r) => r.id === report.resourceId);
                  const reporter = getUser(db, report.reporterId);
                  return (
                    <div key={report.id} className="rounded-xl border border-amber-100 bg-amber-50/50 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-sm font-bold text-navy">
                          {resource ? (
                            <Link href={`/knowledge/${resource.id}`} className="hover:underline">
                              🚩 {resource.title}
                            </Link>
                          ) : (
                            "🚩 Deleted resource"
                          )}
                        </p>
                        <Badge tone="amber">{REPORT_REASON_LABEL[report.reason]}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        Reported by {reporter?.name ?? "a student"} · {timeAgo(report.createdAt)}
                        {report.detail ? ` · “${report.detail}”` : ""}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <form action={resolveResourceReportForm}>
                          <input type="hidden" name="id" value={report.id} />
                          <input type="hidden" name="status" value="reviewed" />
                          <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>Mark reviewed</button>
                        </form>
                        <form action={resolveResourceReportForm}>
                          <input type="hidden" name="id" value={report.id} />
                          <input type="hidden" name="status" value="resolved" />
                          <button
                            className={cn(
                              btnOutline,
                              "border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-600",
                            )}
                          >
                            Remove resource
                          </button>
                        </form>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Departments & tasks */}
          <Card className="p-5">
            <SectionTitle
              right={
                <Badge tone="blue">
                  <ClipboardList className="h-3.5 w-3.5" /> {tasks.filter((t) => t.status !== "done").length}{" "}
                  in progress
                </Badge>
              }
            >
              Departments & tasks
            </SectionTitle>
            <div className="grid gap-2 sm:grid-cols-2">
              {DEPTS.map((d) => {
                const dt = tasks.filter((t) => t.dept === d);
                return (
                  <div key={d} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-navy">{d}</p>
                      <Badge tone={dt.length ? "blue" : "slate"}>
                        {dt.length ? `${dt.length} tasks` : "No tasks"}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-col gap-1.5">
                      {dt.map((t) => {
                        const assignee = getUser(db, t.assigneeId);
                        return (
                          <ActionForm
                            key={t.id}
                            action={advanceTask}
                            hideError
                            className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                          >
                            <input type="hidden" name="taskId" value={t.id} />
                            <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">
                              {t.title}
                            </span>
                            <span className="text-[10px] text-slate-400">{assignee?.name.split(" ")[0]}</span>
                            <button
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                                t.status === "done"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : t.status === "doing"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-slate-200 text-slate-600",
                              )}
                            >
                              click · {t.status}
                            </button>
                          </ActionForm>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              Tip: click a task chip to advance its status (todo → doing → done).
            </p>
          </Card>
        </div>

        {/* Composer + recent */}
        <div className="flex flex-col gap-5">
          <Card className="p-5">
            <SectionTitle right={<Badge tone="teal">Verified</Badge>}>Publish announcement</SectionTitle>
            {me.canAnnounce ? (
              <ActionForm action={createPost} resetOnSuccess className="grid gap-2.5">
                <input type="hidden" name="kind" value="announcement" />
                <input type="hidden" name="official" value="on" />
                <textarea
                  name="content"
                  rows={4}
                  maxLength={2000}
                  required
                  placeholder="Official council announcement — appears on the school feed with the verified badge."
                  className={inputCls + " resize-none"}
                />
                <button className={btnPrimary}>
                  <Megaphone className="h-4 w-4" /> Publish to school feed
                </button>
              </ActionForm>
            ) : (
              <p className="text-xs leading-relaxed text-slate-500">
                Only the council president and the principal can publish verified announcements. You can still
                manage your department tasks, review suggestions and resolve reports.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <SectionTitle right={<Badge tone="slate">Audit log</Badge>}>Recent council actions</SectionTitle>
            {audit.length === 0 ? (
              <p className="text-xs text-slate-400">
                No decisions recorded yet. Approvals, forwards and report resolutions will be logged here.
              </p>
            ) : (
              <ol className="flex flex-col gap-2.5">
                {audit.map((entry) => {
                  const reviewer = getUser(db, entry.reviewedBy ?? "");
                  return (
                    <li key={entry.id} className="rounded-lg bg-slate-50 px-3 py-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-navy">
                        <Badge tone={STATUS_TONE[entry.status] ?? "slate"}>
                          {entry.status.replace(/_/g, " ")}
                        </Badge>
                        <span className="truncate">{entry.title}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {reviewer?.name ?? "Council"} · {entry.reviewedAt ? timeAgo(entry.reviewedAt) : ""}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          <Card className="p-5">
            <SectionTitle>Editorial note</SectionTitle>
            <p className="text-xs leading-relaxed text-slate-500">
              Only council presidents and the principal can publish posts with the verified badge. Council
              members manage their assigned departments, and every decision is recorded with the
              reviewer&apos;s name.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
