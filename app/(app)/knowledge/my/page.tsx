import Link from "next/link";
import { ArrowLeft, BookOpen, CheckCircle2, FileText, Plus, Trash2, Upload } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, SectionTitle, btnPrimary } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { deleteResource, deleteBookListing, toggleBookStatus } from "@/lib/actions";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<string, string> = {
  "study-notes": "Study Notes",
  "solved-papers": "Solved Papers",
  "question-bank": "Question Bank",
};

export default async function MyKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string }>;
}) {
  const db = getDb();
  const me = await requireMe(db);
  const { created } = await searchParams;

  const resources = (db.resources || []).filter((r) => r.userId === me.user.id);
  const books = (db.bookListings || []).filter((b) => b.userId === me.user.id);
  const requests = (db.resourceRequests || []).filter((r) => r.userId === me.user.id);
  const downloads = (db.resourceDownloads || []).filter((d) => resources.some((r) => r.id === d.resourceId));
  const helpful = resources.reduce((sum, r) => sum + (r.helpfulBy?.length ?? 0), 0);

  return (
    <div className="space-y-5">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Knowledge Exchange
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy">My contributions</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Everything you have shared with the Knowledge Exchange community.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/knowledge/books/new" className={btnPrimary}>
            <Plus className="mr-1 h-4 w-4" /> Lend a book
          </Link>
          <Link href="/knowledge/upload" className={btnPrimary}>
            <Upload className="mr-2 h-4 w-4" /> Upload resource
          </Link>
        </div>
      </header>

      {created === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> Your resource is live. Juniors can find it in the Knowledge
          Exchange now.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Resources uploaded", value: resources.length },
          { label: "Downloads received", value: downloads.length },
          { label: "Helpful votes", value: helpful },
          { label: "Books listed", value: books.length },
        ].map((stat) => (
          <Card key={stat.label} className="p-4 text-center">
            <p className="text-xl font-extrabold text-navy">{stat.value}</p>
            <p className="text-[11px] font-semibold text-slate-500">{stat.label}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <SectionTitle right={<Badge tone="blue">{resources.length}</Badge>}>My resources</SectionTitle>
        {resources.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No resources yet"
            body="Share your notes or a completed paper to help other students."
            action={
              <Link href="/knowledge/upload" className={btnPrimary}>
                <Upload className="mr-2 h-4 w-4" /> Upload resource
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {resources.map((resource) => (
              <div
                key={resource.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/knowledge/${resource.id}`}
                    className="text-sm font-bold text-navy hover:underline"
                  >
                    {resource.title}
                  </Link>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                    <span>{CATEGORY_LABEL[resource.category]}</span>
                    <span>·</span>
                    <span>{resource.subject}</span>
                    <span>·</span>
                    <span>{resource.downloads} downloads</span>
                    <span>·</span>
                    <span>{timeAgo(resource.createdAt)}</span>
                  </p>
                </div>
                {resource.status === "removed" && <Badge tone="red">Removed</Badge>}
                <ActionForm action={deleteResource} hideError>
                  <input type="hidden" name="id" value={resource.id} />
                  <button className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100">
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </ActionForm>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionTitle right={<Badge tone="slate">{books.length}</Badge>}>My book listings</SectionTitle>
        {books.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No book listings"
            body="List a textbook you can lend, donate or exchange."
            action={
              <Link href="/knowledge/books/new" className={btnPrimary}>
                <Plus className="mr-1 h-4 w-4" /> Lend a book
              </Link>
            }
          />
        ) : (
          <div className="space-y-2">
            {books.map((book) => (
              <div
                key={book.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy">{book.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {book.author} · {book.subject}
                    {book.grade ? ` · ${book.grade}` : ""} · {book.price > 0 ? `₹${book.price}` : "Free"}
                  </p>
                </div>
                <Badge tone={book.status === "available" ? "green" : "slate"}>
                  {book.status === "available" ? "Available" : "Sold"}
                </Badge>
                <ActionForm action={toggleBookStatus} hideError>
                  <input type="hidden" name="id" value={book.id} />
                  <button className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">
                    {book.status === "available" ? "Mark sold" : "Relist"}
                  </button>
                </ActionForm>
                <ActionForm action={deleteBookListing} hideError>
                  <input type="hidden" name="id" value={book.id} />
                  <button className="text-[11px] font-semibold text-slate-400 hover:text-rose-600">
                    Delete
                  </button>
                </ActionForm>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-5">
        <SectionTitle right={<Badge tone="amber">{requests.length}</Badge>}>My requests</SectionTitle>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-400">
            No requests yet.{" "}
            <Link href="/knowledge/requests" className="font-semibold text-brand hover:underline">
              Ask a senior →
            </Link>
          </p>
        ) : (
          <div className="space-y-2">
            {requests.map((request) => (
              <div key={request.id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-semibold text-navy">{request.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {request.subject} · {request.grade} · {timeAgo(request.createdAt)}
                  </p>
                </div>
                <Badge tone={request.fulfilled ? "green" : "amber"}>
                  {request.fulfilled ? "Fulfilled" : "Open"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
