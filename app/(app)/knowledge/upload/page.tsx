import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, GraduationCap, Upload, ShieldAlert } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { EXAM_TYPES, GRADE_LEVELS } from "@/lib/types";
import { Card, SectionTitle, btnPrimary, cn, inputCls, selectCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createResourceAndGo } from "@/lib/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Share a resource — Sorum" };

const CATEGORY_OPTIONS = [
  { value: "study-notes", label: "Study Notes" },
  { value: "solved-papers", label: "Solved Papers & Answer Sheets" },
  { value: "question-bank", label: "Question Bank & Practice" },
];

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

const YEAR_OPTIONS = (() => {
  const now = new Date().getFullYear();
  return Array.from({ length: 8 }, (_, index) => `${now - index}`);
})();

export default async function UploadResourcePage() {
  const db = getDb();
  const me = await requireMe(db);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Knowledge Exchange
      </Link>

      <header>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
          <Upload className="h-6 w-6 text-brand" /> Share a resource
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Upload notes, a previously completed paper or a practice question set to help other students.
        </p>
      </header>

      <Card className="border-l-2 border-amber-400 bg-amber-50/60 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="text-sm leading-relaxed text-amber-900">
            <p className="font-bold">Before you upload</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">
              <li>Only share previously completed or legitimately released work.</li>
              <li>Never upload leaked upcoming examination papers.</li>
              <li>Remove personal information, student IDs and private teacher comments.</li>
              <li>Explain your approach so others learn — don&apos;t just share answers.</li>
            </ul>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle>Resource details</SectionTitle>
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <GraduationCap className="h-4 w-4 text-brand" />
          Uploading as <strong className="text-navy">{me.user.name}</strong>
          <span className="text-slate-400">·</span>
          <span className="font-semibold text-navy">{me.user.grade}</span>
          <span className="ml-auto text-[11px] text-slate-400">Grade taken from your profile</span>
        </div>

        <ActionForm action={createResourceAndGo} resetOnSuccess className="flex flex-col gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="category">
              Category
            </label>
            <select
              id="category"
              name="category"
              defaultValue="study-notes"
              className={cn(selectCls, "text-sm")}
              required
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="title">
              Title
            </label>
            <input
              id="title"
              name="title"
              maxLength={120}
              placeholder="e.g. Class 11 Physics — Mechanics revision notes"
              className={cn(inputCls, "text-sm")}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="subject">
                Subject
              </label>
              <select
                id="subject"
                name="subject"
                defaultValue="Mathematics"
                className={cn(selectCls, "text-sm")}
                required
              >
                {SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="chapter">
                Chapter / topic <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="chapter"
                name="chapter"
                maxLength={60}
                placeholder="e.g. Mechanics"
                className={cn(inputCls, "text-sm")}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="targetGrade">
                For grade <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="targetGrade"
                name="targetGrade"
                defaultValue=""
                className={cn(selectCls, "text-sm")}
              >
                <option value="">Everyone</option>
                {GRADE_LEVELS.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="examType">
                Exam type <span className="font-normal text-slate-400">(papers)</span>
              </label>
              <select id="examType" name="examType" defaultValue="" className={cn(selectCls, "text-sm")}>
                <option value="">Not a paper</option>
                {EXAM_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="academicYear">
                Academic year <span className="font-normal text-slate-400">(papers)</span>
              </label>
              <select
                id="academicYear"
                name="academicYear"
                defaultValue=""
                className={cn(selectCls, "text-sm")}
              >
                <option value="">Not a paper</option>
                {YEAR_OPTIONS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="-mt-1 text-[11px] leading-relaxed text-slate-400">
            Solved papers and answer sheets need an exam type and academic year. Adding a target grade helps
            juniors find material at their level.
          </p>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              maxLength={1000}
              placeholder="What does this resource cover? How did you approach it? Anything a junior should know?"
              className={cn(inputCls, "resize-none text-sm")}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="tags">
              Tags <span className="font-normal text-slate-400">(comma separated, up to 5)</span>
            </label>
            <input
              id="tags"
              name="tags"
              maxLength={200}
              placeholder="e.g. physics, mechanics, formula-sheet"
              className={cn(inputCls, "text-sm")}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="file">
              File <span className="font-normal text-slate-400">(PDF or image, up to 2 MB)</span>
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand"
              required
            />
          </div>

          <button className={cn(btnPrimary, "mt-1 w-full")}>
            <Upload className="h-4 w-4" /> Publish resource
          </button>
        </ActionForm>
      </Card>
    </div>
  );
}
