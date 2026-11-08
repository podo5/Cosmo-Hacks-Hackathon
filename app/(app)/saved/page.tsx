import Link from "next/link";
import { Bookmark, BookOpen, Download } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, isLeaderOf, sortedPosts } from "@/lib/db";
import { postView } from "@/lib/view";
import { Badge, Card, EmptyState, SectionTitle, btnPrimary } from "@/components/ui";
import { PostCard } from "@/components/post-card";

export const dynamic = "force-dynamic";

export default async function SavedPostsPage() {
  const db = getDb();
  const me = await requireMe(db);

  const savedIds = new Set(db.saved.filter((row) => row.userId === me.user.id).map((row) => row.postId));
  const posts = sortedPosts(db)
    .filter((post) => savedIds.has(post.id))
    .map((post) => postView(db, me.user.id, post, isLeaderOf));

  const resourceIds = new Set(
    (db.resourceBookmarks || []).filter((row) => row.userId === me.user.id).map((row) => row.resourceId),
  );
  const resources = (db.resources || []).filter(
    (resource) => resourceIds.has(resource.id) && resource.status === "active",
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
          <Bookmark className="h-6 w-6" /> Saved
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Posts and Knowledge Exchange resources you saved. Only you can see this list.
        </p>
      </div>

      {resources.length > 0 && (
        <Card className="p-4">
          <SectionTitle right={<Badge tone="blue">{resources.length}</Badge>}>Saved resources</SectionTitle>
          <div className="space-y-2">
            {resources.map((resource) => (
              <div
                key={resource.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-brand">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/knowledge/${resource.id}`}
                    className="line-clamp-1 text-sm font-bold text-navy hover:underline"
                  >
                    {resource.title}
                  </Link>
                  <p className="text-[11px] text-slate-500">
                    {resource.subject} · {resource.grade}
                    {resource.targetGrade ? ` · for ${resource.targetGrade}` : ""}
                  </p>
                </div>
                <Link
                  href={`/api/resource/${resource.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand hover:bg-blue-50"
                >
                  <Download className="h-3 w-3" /> Download
                </Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {posts.length === 0 && resources.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          body="Tap the bookmark icon on a post or a Knowledge Exchange resource to keep it here."
          action={
            <Link href="/home" className={btnPrimary}>
              Browse the feed
            </Link>
          }
        />
      ) : (
        posts.map((vm) => <PostCard key={vm.post.id} vm={vm} meId={me.user.id} path="/saved" />)
      )}
    </div>
  );
}
