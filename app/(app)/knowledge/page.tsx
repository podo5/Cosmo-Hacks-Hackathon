import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Download,
  FileText,
  GraduationCap,
  Plus,
  Search,
  Upload,
  User,
} from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, SectionTitle, btnPrimary, cn, inputCls } from "@/components/ui";
import { ResourceDownloadButton, BookmarkButton } from "@/components/resource-actions";
import type { BookListing, BookListingKind, DB, Resource } from "@/lib/types";
import { GRADE_LEVELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const CATEGORY_LABEL: Record<string, string> = {
  "study-notes": "Study Notes",
  "solved-papers": "Solved Papers",
  "question-bank": "Question Bank",
};

const CONDITION_LABEL: Record<string, string> = {
  new: "Like new",
  good: "Good",
  fair: "Fair",
  worn: "Well used",
};

const BOOK_KIND_LABEL: Record<BookListingKind, string> = {
  lend: "Lending",
  donate: "Donation",
  exchange: "Exchange",
};

const TABS = [
  { key: "all", label: "All" },
  { key: "study-notes", label: "Study Notes" },
  { key: "solved-papers", label: "Solved Papers" },
  { key: "books", label: "Books & Textbooks" },
  { key: "question-bank", label: "Question Bank" },
  { key: "saved", label: "Saved" },
];

const SORTS = [
  { key: "newest", label: "Newest" },
  { key: "downloads", label: "Most downloaded" },
  { key: "helpful", label: "Most helpful" },
];

const VALID_TABS = new Set(TABS.map((t) => t.key));

type Props = {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    subject?: string;
    grade?: string;
    chapter?: string;
    sort?: string;
  }>;
};

export default async function KnowledgePage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const params = await searchParams;
  const q = params.q ?? "";
  const subject = params.subject ?? "";
  const grade = params.grade ?? "";
  const chapter = params.chapter ?? "";
  const sort = params.sort ?? "newest";
  const tab = params.tab && VALID_TABS.has(params.tab) ? params.tab : "all";
  const savedOnly = tab === "saved";
  const activeTab = savedOnly ? "all" : tab === "requests" ? "all" : tab;
  const activeSort = SORTS.some((option) => option.key === sort) ? sort : "newest";
  const query = q.trim().toLowerCase();

  const bookmarks = (db.resourceBookmarks || []).filter((b) => b.userId === me.user.id);
  const bookmarkedIds = new Set(bookmarks.map((b) => b.resourceId));

  const resources = (db.resources || []).filter(
    (r) => r.status === "active" && r.schoolId === me.user.schoolId,
  );
  const books = (db.bookListings || []).filter((b) => b.status === "available");

  const resourceItems = resources
    .filter((r) => matchesResource(r, activeTab, subject, grade, chapter, query))
    .filter((r) => !savedOnly || bookmarkedIds.has(r.id))
    .sort((a, b) => {
      if (activeSort === "downloads")
        return (b.downloads ?? 0) - (a.downloads ?? 0) || b.createdAt - a.createdAt;
      if (activeSort === "helpful") {
        return (b.helpfulBy?.length ?? 0) - (a.helpfulBy?.length ?? 0) || b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });

  const showBooks = !savedOnly && (activeTab === "all" || activeTab === "books");
  const bookItems = showBooks
    ? books.filter((b) => matchesBook(b, subject, grade, query)).sort((a, b) => b.createdAt - a.createdAt)
    : [];

  const subjects = Array.from(
    new Set([...resources.map((r) => r.subject), ...books.map((b) => b.subject)]),
  ).sort();
  const chapters = Array.from(
    new Set(resources.filter((r) => r.chapter).map((r) => r.chapter as string)),
  ).sort();

  const myResources = resources.filter((r) => r.userId === me.user.id);
  const myDownloads = (db.resourceDownloads || []).filter((d) => d.userId === me.user.id).length;
  const openRequests = (db.resourceRequests || []).filter((r) => !r.fulfilled).length;
  const totalVisible = resourceItems.length + bookItems.length;

  const qs = (overrides: Record<string, string>) => {
    const next = new URLSearchParams({
      tab,
      q,
      subject,
      grade,
      chapter,
      sort: activeSort,
      ...overrides,
    });
    for (const [key, value] of [...next.entries()]) if (!value) next.delete(key);
    return next.toString();
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <BookOpen className="h-6 w-6 text-brand" /> Knowledge Exchange
          </h1>
          <p className="mt-0.5 max-w-2xl text-sm text-slate-500">
            Share what you know. Learn from one another — notes, solved papers, books and practice resources
            from students across your school.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{totalVisible} items</Badge>
          <Link
            href="/knowledge/requests"
            className={cn(btnPrimary, "border border-blue-200 bg-white !text-brand hover:bg-blue-50")}
          >
            <GraduationCap className="h-4 w-4" /> Ask a Senior
          </Link>
          <Link href="/knowledge/books/new" className={cn(btnPrimary, "bg-teal-500 hover:bg-teal-600")}>
            <Plus className="h-4 w-4" /> Lend a book
          </Link>
          <Link href="/knowledge/upload" className={btnPrimary}>
            <Upload className="h-4 w-4" /> Upload resource
          </Link>
        </div>
      </header>

      <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/knowledge?${qs({ tab: t.key })}`}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
              tab === t.key
                ? "border-brand bg-brand text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
            )}
          >
            {t.key === "saved" ? (
              <span className="inline-flex items-center gap-1">
                <Bookmark className="h-3 w-3" /> {t.label}
                {bookmarks.length > 0 && <span className="opacity-70">({bookmarks.length})</span>}
              </span>
            ) : (
              t.label
            )}
          </Link>
        ))}
        <Link
          href="/knowledge/requests"
          className="whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
        >
          Ask a Senior {openRequests > 0 && <span className="opacity-70">({openRequests} open)</span>}
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <form action="/knowledge" method="get" className="relative w-full">
            <input type="hidden" name="tab" value={tab} />
            <input type="hidden" name="subject" value={subject} />
            <input type="hidden" name="grade" value={grade} />
            <input type="hidden" name="chapter" value={chapter} />
            <input type="hidden" name="sort" value={activeSort} />
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search title, subject, chapter, tag…"
              aria-label="Search Knowledge Exchange"
              className={cn(inputCls, "py-2.5 pl-9 text-sm")}
            />
          </form>

          {subjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Subject
              </span>
              <Link
                href={`/knowledge?${qs({ subject: "" })}`}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                  !subject
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                All
              </Link>
              {subjects.map((s) => (
                <Link
                  key={s}
                  href={`/knowledge?${qs({ subject: s === subject ? "" : s })}`}
                  className={cn(
                    "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                    subject === s
                      ? "border-brand bg-brand text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                  )}
                >
                  {s}
                </Link>
              ))}
            </div>
          )}

          {chapters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Chapter
              </span>
              <Link
                href={`/knowledge?${qs({ chapter: "" })}`}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                  !chapter
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                All
              </Link>
              {chapters.map((c) => (
                <Link
                  key={c}
                  href={`/knowledge?${qs({ chapter: c === chapter ? "" : c })}`}
                  className={cn(
                    "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                    chapter === c
                      ? "border-brand bg-brand text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                  )}
                >
                  {c}
                </Link>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">Sort by</span>
            {SORTS.map((option) => (
              <Link
                key={option.key}
                href={`/knowledge?${qs({ sort: option.key })}`}
                className={cn(
                  "whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                  activeSort === option.key
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {option.label}
              </Link>
            ))}
            {grade && (
              <Link
                href={`/knowledge?${qs({ grade: "" })}`}
                className="whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700"
              >
                {grade} ✕
              </Link>
            )}
          </div>

          {savedOnly && (
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-blue-900">
              <Bookmark className="h-3.5 w-3.5" />
              Showing resources you saved. Tap Save on any card to add or remove it here.
            </div>
          )}

          <section>
            <SectionTitle
              right={<span className="text-xs font-semibold text-slate-400">{resourceItems.length}</span>}
            >
              {savedOnly ? "Saved resources" : "Resources"}
            </SectionTitle>
            {resourceItems.length === 0 ? (
              <EmptyState
                icon={savedOnly ? Bookmark : BookOpen}
                title={savedOnly ? "No saved resources yet" : "No resources match"}
                body={
                  savedOnly
                    ? "Tap Save on a resource and it will be waiting for you here."
                    : "Try a different filter, or be the first to share a resource."
                }
                action={
                  <Link href={savedOnly ? "/knowledge" : "/knowledge/upload"} className={btnPrimary}>
                    {savedOnly ? (
                      <>
                        <BookOpen className="mr-2 h-4 w-4" /> Browse resources
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" /> Upload resource
                      </>
                    )}
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {resourceItems.map((resource) => (
                  <ResourceCard
                    key={resource.id}
                    resource={resource}
                    db={db}
                    meId={me.user.id}
                    bookmarked={bookmarkedIds.has(resource.id)}
                  />
                ))}
              </div>
            )}
          </section>

          {showBooks && (
            <section>
              <SectionTitle
                right={
                  <Link
                    href="/knowledge/books/new"
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                  >
                    <Plus className="h-3 w-3" /> Lend a book
                  </Link>
                }
              >
                Books & textbooks{" "}
                <span className="ml-1 text-xs font-semibold text-slate-400">{bookItems.length}</span>
              </SectionTitle>
              {bookItems.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No books match"
                  body="Lend, donate or exchange a textbook with another student."
                  action={
                    <Link href="/knowledge/books/new" className={btnPrimary}>
                      <Plus className="mr-2 h-4 w-4" /> List a book
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {bookItems.map((book) => (
                    <BookCard key={book.id} book={book} db={db} meId={me.user.id} />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="border-l-2 border-blue-400 bg-blue-50/50 p-4">
            <div className="flex items-start gap-3">
              <span className="shrink-0 text-2xl">🎓</span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy">Seniors, share what you know</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  Upload notes, solved papers or practice questions to help students in lower grades. Your
                  grade is shown on every upload so juniors know it came from a senior.
                </p>
                <Link
                  href="/knowledge/upload"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
                >
                  Upload a resource <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle>My contributions</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-lg font-extrabold text-navy">{myResources.length}</p>
                <p className="text-[11px] text-slate-500">Uploaded</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-lg font-extrabold text-navy">{myDownloads}</p>
                <p className="text-[11px] text-slate-500">Downloaded</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link
                href="/knowledge/my"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
              >
                Manage my resources <ArrowRight className="h-3 w-3" />
              </Link>
              <Link
                href={`/knowledge?${qs({ tab: "saved" })}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-brand hover:underline"
              >
                Saved ({bookmarks.length})
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle>Browse by grade</SectionTitle>
            <div className="flex flex-wrap gap-1.5">
              {GRADE_LEVELS.map((g) => {
                const active = grade === g;
                return (
                  <Link
                    key={g}
                    href={`/knowledge?${qs({ grade: active ? "" : g })}`}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition",
                      active
                        ? "border-brand bg-brand text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                    )}
                  >
                    {g}
                  </Link>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Resources from higher grades are marked with a &ldquo;For&rdquo; badge and include the
              author&rsquo;s grade.
            </p>
          </Card>

          <Card className="p-4">
            <SectionTitle>Books &amp; textbooks</SectionTitle>
            <p className="text-sm leading-relaxed text-slate-600">
              Lend a book for a term, donate one you no longer need, or swap it for another title. Arrange
              handover on campus through in-app messages.
            </p>
            <Link
              href="/knowledge/books/new"
              className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
            >
              List a book <ArrowRight className="h-3 w-3" />
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function matchesResource(
  r: Resource,
  tab: string,
  subject: string,
  grade: string,
  chapter: string,
  query: string,
) {
  if (tab !== "all" && tab !== r.category) return false;
  if (subject && r.subject.toLowerCase() !== subject.toLowerCase()) return false;
  if (grade && r.grade !== grade && r.targetGrade !== grade) return false;
  if (chapter && (r.chapter ?? "").toLowerCase() !== chapter.toLowerCase()) return false;
  if (query) {
    const hay =
      `${r.title} ${r.subject} ${r.chapter ?? ""} ${r.description} ${r.tags.join(" ")} ${r.examType ?? ""} ${r.academicYear ?? ""}`.toLowerCase();
    if (!hay.includes(query)) return false;
  }
  return true;
}

function matchesBook(b: BookListing, subject: string, grade: string, query: string) {
  if (subject && b.subject.toLowerCase() !== subject.toLowerCase()) return false;
  if (grade && b.grade !== grade) return false;
  if (query) {
    const hay = `${b.title} ${b.author} ${b.subject} ${b.description ?? ""}`.toLowerCase();
    if (!hay.includes(query)) return false;
  }
  return true;
}

/** Only render a thumbnail for known image files or the seeded https covers. */
function resourceThumbnail(resource: Resource): string | null {
  if (resource.fileMime.startsWith("image/") && resource.fileUrl.startsWith("data:")) return resource.fileUrl;
  if (resource.fileUrl.startsWith("https://")) return resource.fileUrl;
  return null;
}

function ResourceCard({
  resource,
  db,
  meId,
  bookmarked,
}: {
  resource: Resource;
  db: DB;
  meId: string;
  bookmarked: boolean;
}) {
  const author = getUser(db, resource.userId);
  const helpful = (resource.helpfulBy || []).includes(meId);
  const thumbnail = resourceThumbnail(resource);

  return (
    <Card className="flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/knowledge/${resource.id}`} className="block">
        <div className="relative h-36 overflow-hidden bg-gradient-to-br from-navy to-blue-700">
          {thumbnail ? (
            <div
              role="img"
              aria-label={`Cover image for ${resource.title}`}
              className="h-full w-full bg-cover bg-center"
              style={{
                backgroundImage: `url("${thumbnail.replace(/"/g, "%22")}"), linear-gradient(135deg, #172b50, #1d4ed8)`,
              }}
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-white">
              <div className="flex flex-col items-center gap-1">
                <FileText className="h-9 w-9 text-blue-100" />
                <span className="text-[10px] font-semibold text-blue-100">PDF resource</span>
              </div>
            </div>
          )}
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-navy shadow-sm">
            {CATEGORY_LABEL[resource.category]}
          </span>
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm">
            <Download className="h-3 w-3" /> {resource.downloads}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <Link href={`/knowledge/${resource.id}`}>
          <p className="line-clamp-2 text-sm font-bold text-navy hover:text-brand">{resource.title}</p>
        </Link>
        <div className="mt-1.5 flex flex-wrap gap-1">
          <Badge tone="slate">{resource.subject}</Badge>
          <Badge tone="slate">{resource.grade}</Badge>
          {resource.targetGrade && <Badge tone="blue">For {resource.targetGrade}</Badge>}
          {resource.examType && <Badge tone="teal">{resource.examType}</Badge>}
          {resource.academicYear && <Badge tone="amber">{resource.academicYear}</Badge>}
        </div>
        <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
          {resource.description}
        </p>
        <div className="mt-auto flex items-center gap-1.5 pt-2 text-[11px] text-slate-500">
          <User className="h-3 w-3 text-slate-400" />
          {author ? (
            <Link href={`/profile/${author.id}`} className="font-semibold text-navy hover:underline">
              {author.name}
            </Link>
          ) : (
            "A student"
          )}
          <span className="text-slate-300">·</span>
          <span>{timeAgo(resource.createdAt)}</span>
          {helpful && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-semibold text-emerald-600">Helpful</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 border-t border-slate-100 p-2.5">
        <div className="flex-1">
          <ResourceDownloadButton id={resource.id} compact />
        </div>
        <BookmarkButton id={resource.id} bookmarked={bookmarked} compact />
      </div>
    </Card>
  );
}

function BookCard({ book, db, meId }: { book: BookListing; db: DB; meId: string }) {
  const owner = getUser(db, book.userId);
  return (
    <Card className="flex flex-col overflow-hidden transition hover:shadow-md">
      <div className="flex gap-3 p-4">
        <div className="h-28 w-[80px] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-navy to-blue-700 text-white">
          {book.photo ? (
            <img src={book.photo} alt={`Cover of ${book.title}`} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1 p-1 text-center">
              <BookOpen className="h-5 w-5 text-blue-200" />
              <span className="line-clamp-3 text-[8px] font-bold leading-tight">{book.title}</span>
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1">
            <Badge tone="green">{BOOK_KIND_LABEL[book.kind]}</Badge>
            <Badge tone="slate">{CONDITION_LABEL[book.condition]}</Badge>
          </div>
          <p className="mt-1 line-clamp-2 text-sm font-bold text-navy">{book.title}</p>
          <p className="text-[11px] text-slate-500">{book.author}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge tone="slate">{book.subject}</Badge>
            {book.grade && <Badge tone="slate">{book.grade}</Badge>}
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-navy">
            {book.price > 0 ? `₹${book.price}` : "Free"}
            {book.price > 0 && <span className="ml-1 text-[10px] font-medium text-slate-400">deposit</span>}
          </p>
        </div>
      </div>
      {book.description && (
        <p className="line-clamp-2 px-4 pb-2 text-xs leading-relaxed text-slate-500">{book.description}</p>
      )}
      <div className="mt-auto flex items-center gap-2 border-t border-slate-100 p-3">
        {owner && (
          <p className="min-w-0 flex-1 truncate text-[11px] text-slate-400">
            <Link href={`/profile/${owner.id}`} className="font-semibold text-navy hover:underline">
              {owner.name}
            </Link>
          </p>
        )}
        {owner && owner.id !== meId && (
          <Link href={`/messages/new?to=${owner.id}`} className={cn(btnPrimary, "px-2.5 py-1 text-[11px]")}>
            Message owner
          </Link>
        )}
      </div>
    </Card>
  );
}
