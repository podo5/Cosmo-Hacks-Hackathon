import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Download,
  FileText,
  Flag,
  GraduationCap,
  User,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { formatBytes } from "@/lib/validation";
import { Badge, Card, SectionTitle, btnOutline, cn, inputCls, selectCls } from "@/components/ui";
import { ResourceDownloadButton, BookmarkButton, HelpfulButton } from "@/components/resource-actions";
import { reportResourceForm } from "@/lib/actions";
import { REPORT_REASONS, REPORT_REASON_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<string, string> = {
  "study-notes": "Study Notes",
  "solved-papers": "Solved Papers & Answer Sheets",
  "question-bank": "Question Bank",
};

type Props = { params: Promise<{ id: string }> };

export default async function ResourceDetailPage({ params }: Props) {
  const { id } = await params;
  const db = getDb();
  const me = await requireMe(db);
  const resource = (db.resources || []).find((r) => r.id === id);

  if (!resource || (resource.status !== "active" && resource.userId !== me.user.id)) notFound();

  const author = getUser(db, resource.userId);
  const bookmarked = (db.resourceBookmarks || []).some(
    (b) => b.resourceId === resource.id && b.userId === me.user.id,
  );
  const helpful = (resource.helpfulBy || []).includes(me.user.id);
  const helpfulCount = resource.helpfulBy?.length ?? 0;
  const alreadyReported = (db.resourceReports || []).some(
    (r) => r.resourceId === resource.id && r.reporterId === me.user.id,
  );
  const thumbnail = resourceThumbnail(resource);

  const related = (db.resources || [])
    .filter(
      (r) =>
        r.id !== resource.id &&
        r.status === "active" &&
        r.schoolId === resource.schoolId &&
        (r.subject === resource.subject || r.category === resource.category),
    )
    .slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Knowledge Exchange
      </Link>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <Badge tone="navy">{CATEGORY_LABEL[resource.category]}</Badge>
          <Badge tone="slate">{resource.subject}</Badge>
          <Badge tone="slate">{resource.grade}</Badge>
          {resource.targetGrade && <Badge tone="blue">For {resource.targetGrade}</Badge>}
          {resource.examType && <Badge tone="teal">{resource.examType}</Badge>}
          {resource.academicYear && <Badge tone="amber">{resource.academicYear}</Badge>}
          <span className="ml-auto flex items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Download className="h-3 w-3" /> {resource.downloads} downloads
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" /> {timeAgo(resource.createdAt)}
            </span>
          </span>
        </div>

        <div className="p-5">
          <h1 className="text-2xl font-extrabold text-navy">{resource.title}</h1>
          {resource.chapter && (
            <p className="mt-1 text-sm font-semibold text-slate-500">Chapter / topic: {resource.chapter}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-brand">
              <User className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-slate-400">Shared by</p>
              {author ? (
                <Link href={`/profile/${author.id}`} className="text-sm font-bold text-navy hover:underline">
                  {author.name}
                </Link>
              ) : (
                <span className="text-sm font-bold text-navy">A student</span>
              )}
            </div>
            <Badge tone="blue">
              <GraduationCap className="mr-1 h-3 w-3" /> {resource.grade}
            </Badge>
          </div>

          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-slate-700">{resource.description}</p>

          {resource.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {resource.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Preview */}
          <div className="mt-5">
            <SectionTitle>Preview</SectionTitle>
            {thumbnail ? (
              <div
                role="img"
                aria-label={`Preview of ${resource.title}`}
                className="h-[320px] w-full rounded-xl border border-slate-200 bg-slate-50 bg-contain bg-center bg-no-repeat sm:h-[380px]"
                style={{
                  backgroundImage: `url("${thumbnail.replace(/"/g, "%22")}"), linear-gradient(135deg, #172b50, #1d4ed8)`,
                }}
              />
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6">
                <FileText className="h-8 w-8 text-slate-400" />
                <div>
                  <p className="text-sm font-semibold text-navy">{resource.fileName}</p>
                  <p className="text-[11px] text-slate-500">
                    {resource.fileMime}
                    {resource.fileSize > 0 ? ` · ${formatBytes(resource.fileSize)}` : ""}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <ResourceDownloadButton id={resource.id} label="Download resource" />
            <BookmarkButton id={resource.id} bookmarked={bookmarked} />
            <HelpfulButton id={resource.id} helpful={helpful} count={helpfulCount} />

            {!alreadyReported && (
              <details className="relative ml-auto">
                <summary
                  className={cn(
                    btnOutline,
                    "cursor-pointer list-none text-rose-600 [&::-webkit-details-marker]:hidden",
                  )}
                >
                  <Flag className="mr-1.5 inline h-3.5 w-3.5" /> Report
                </summary>
                <div className="absolute right-0 top-11 z-20 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                  <p className="mb-2 text-[11px] leading-relaxed text-slate-500">
                    Reports go to the student council. Do not use this for academic disagreement — only for
                    inappropriate, unsafe or unauthorised material.
                  </p>
                  <form action={reportResourceForm}>
                    <input type="hidden" name="resourceId" value={resource.id} />
                    <select name="reason" className={cn(selectCls, "text-xs")} required>
                      {REPORT_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {REPORT_REASON_LABEL[reason]}
                        </option>
                      ))}
                    </select>
                    <textarea
                      name="detail"
                      rows={2}
                      maxLength={500}
                      placeholder="Optional detail"
                      className={cn(inputCls, "mt-2 resize-none text-xs")}
                    />
                    <button className="mt-2 w-full rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">
                      Submit report
                    </button>
                  </form>
                </div>
              </details>
            )}
            {alreadyReported && (
              <span className="ml-auto rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                You reported this resource
              </span>
            )}
          </div>

          <p className="mt-4 rounded-xl bg-blue-50/70 px-3 py-2 text-[11px] leading-relaxed text-blue-900">
            <strong>Academic integrity:</strong> only share previously completed or legitimately released
            work. Never upload leaked upcoming exams, and never present someone else&apos;s work as your own.
            Remove personal details and private teacher comments before uploading.
          </p>
        </div>
      </Card>

      {related.length > 0 && (
        <Card className="p-5">
          <SectionTitle>Related resources</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/knowledge/${r.id}`}
                className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-200 hover:bg-slate-50"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-brand">
                  <BookOpen className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-sm font-bold text-navy">{r.title}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    {r.subject} · {r.grade}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/** Only render a preview for known image files or the seeded https covers. */
function resourceThumbnail(resource: { fileMime: string; fileUrl: string }): string | null {
  if (resource.fileMime.startsWith("image/") && resource.fileUrl.startsWith("data:")) {
    return resource.fileUrl;
  }
  if (resource.fileUrl.startsWith("https://")) return resource.fileUrl;
  return null;
}
