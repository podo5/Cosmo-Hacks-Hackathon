import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, BookOpen, Info, Plus } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { GRADE_LEVELS } from "@/lib/types";
import { Card, SectionTitle, btnPrimary, cn, inputCls, selectCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createBookListingAndGo } from "@/lib/actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Lend a book — Sorum" };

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

const KINDS = [
  { value: "lend", label: "Lend — returned after a term" },
  { value: "donate", label: "Donate — keep it" },
  { value: "exchange", label: "Exchange — swap for another title" },
];

const CONDITIONS = [
  { value: "new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
  { value: "worn", label: "Well used" },
];

export default async function NewBookPage() {
  const db = getDb();
  await requireMe(db);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/knowledge?tab=books"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Knowledge Exchange
      </Link>

      <header>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
          <BookOpen className="h-6 w-6 text-brand" /> Lend a book
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          List a textbook you can lend, donate or exchange. Buyers message you in the app — never share phone
          numbers or addresses.
        </p>
      </header>

      <Card className="border-l-2 border-blue-400 bg-blue-50/60 p-4">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <ul className="list-disc space-y-0.5 pl-4 text-[12px] leading-relaxed text-blue-900">
            <li>Only list books you own and are allowed to lend.</li>
            <li>Agree a handover in a public campus spot during school hours.</li>
            <li>Mention any writing, highlighting or missing pages in the description.</li>
          </ul>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle>Book details</SectionTitle>
        <ActionForm action={createBookListingAndGo} className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="kind">
                Listing type
              </label>
              <select id="kind" name="kind" defaultValue="lend" className={cn(selectCls, "text-sm")}>
                {KINDS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="condition">
                Condition
              </label>
              <select
                id="condition"
                name="condition"
                defaultValue="good"
                className={cn(selectCls, "text-sm")}
              >
                {CONDITIONS.map((condition) => (
                  <option key={condition.value} value={condition.value}>
                    {condition.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="title">
              Title
            </label>
            <input
              id="title"
              name="title"
              maxLength={120}
              placeholder="e.g. Concepts of Physics — Volume 1"
              className={cn(inputCls, "text-sm")}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="author">
                Author
              </label>
              <input
                id="author"
                name="author"
                maxLength={100}
                placeholder="e.g. H. C. Verma"
                className={cn(inputCls, "text-sm")}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="subject">
                Subject
              </label>
              <select
                id="subject"
                name="subject"
                defaultValue="Mathematics"
                className={cn(selectCls, "text-sm")}
              >
                {SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="grade">
                Grade <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select id="grade" name="grade" defaultValue="" className={cn(selectCls, "text-sm")}>
                <option value="">Not grade-specific</option>
                {GRADE_LEVELS.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="price">
                Deposit / price <span className="font-normal text-slate-400">(₹, lending only)</span>
              </label>
              <input
                id="price"
                name="price"
                type="number"
                min={0}
                max={10000}
                step={1}
                defaultValue={0}
                className={cn(inputCls, "text-sm")}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="description">
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={1000}
              placeholder="Edition, condition details, what it covers, how long you can lend it…"
              className={cn(inputCls, "resize-none text-sm")}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-500" htmlFor="photo">
              Cover photo <span className="font-normal text-slate-400">(optional, up to 2 MB)</span>
            </label>
            <input
              id="photo"
              name="photo"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand"
            />
          </div>

          <button className={cn(btnPrimary, "mt-1 w-full")}>
            <Plus className="h-4 w-4" /> Publish listing
          </button>
        </ActionForm>
      </Card>
    </div>
  );
}
