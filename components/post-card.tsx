import {
  Bookmark,
  CalendarDays,
  FileText,
  Flag,
  Heart,
  Link as LinkIcon,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { addComment, deletePost, reportPost, toggleLike, toggleSave } from "../lib/actions";
import { timeAgo, colorFor, initials } from "../lib/format";
import { KIND_LABEL } from "../lib/view";
import { formatBytes } from "../lib/validation";
import { Avatar, Badge, Card, cn, inputCls } from "./ui";
import { ActionForm } from "./action-form";
import { ShareButton } from "./share";
import type { PostVM } from "../lib/view";

export function PostCard({ vm, meId, path = "/home" }: { vm: PostVM; meId: string; path?: string }) {
  const { post, author, likes, comments, liked, saved, canDelete, eventTitle } = vm;
  const attachmentLabel = post.attachmentName ?? "Attachment";
  const attachmentSize = post.attachmentSize ? formatBytes(post.attachmentSize) : "";
  const isOrg = author.type === "org";

  return (
    <Card className="overflow-hidden border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start gap-3 p-4">
        <Link
          href={isOrg ? `/communities/${author.slug}` : `/profile/${author.id}`}
          className="flex-shrink-0"
        >
          <Avatar
            name={author.initials}
            emoji={author.emoji}
            src={author.avatar}
            color={author.color}
            size={40}
            ring
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link
              href={isOrg ? `/communities/${author.slug}` : `/profile/${author.id}`}
              className="font-bold text-navy hover:underline"
            >
              {author.name}
            </Link>
            {post.official && (
              <Badge tone="navy" className="gap-1 flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Verified
              </Badge>
            )}
            <Badge tone={kindTone(post.kind)}>{KIND_LABEL[post.kind]}</Badge>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span>{author.sub}</span>
            {author.sub && <span>·</span>}
            <span>{timeAgo(post.createdAt)}</span>
          </div>
        </div>
        <details className="relative ml-2">
          <summary
            className="grid h-7 w-7 cursor-pointer list-none place-items-center rounded-full text-slate-400 hover:bg-slate-100 [&::-webkit-details-marker]:hidden"
            aria-label="Post actions"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </summary>
          <div className="absolute right-0 top-8 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            {!canDelete && (
              <ActionForm action={reportPost}>
                <input type="hidden" name="postId" value={post.id} />
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50">
                  <Flag className="h-3.5 w-3.5" /> Report post
                </button>
              </ActionForm>
            )}
            {canDelete && (
              <ActionForm action={deletePost}>
                <input type="hidden" name="postId" value={post.id} />
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">
                  <Trash2 className="h-3.5 w-3.5" /> Delete post
                </button>
              </ActionForm>
            )}
          </div>
        </details>
      </div>

      {post.content && (
        <div className="px-4 pb-3">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{post.content}</p>
        </div>
      )}

      {post.attachment && post.attachmentType === "image" && (
        <div className="mx-4 mb-3">
          <img
            src={post.attachment}
            alt={post.linkTitle || attachmentLabel}
            className="max-h-80 w-full rounded-xl object-cover"
            loading="lazy"
          />
          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
            <Paperclip className="h-3 w-3" />
            <span className="truncate">{attachmentLabel}</span>
            {attachmentSize && <span>· {attachmentSize}</span>}
          </div>
        </div>
      )}

      {post.attachment && post.attachmentType === "file" && (
        <div className="mx-4 mb-3">
          {post.attachmentMime === "application/pdf" && (
            <object
              data={post.attachment}
              type="application/pdf"
              className="mb-2 h-48 w-full rounded-lg border border-slate-200"
              aria-label={`Preview of ${attachmentLabel}`}
            >
              <p className="p-4 text-sm text-slate-500">Your browser can&apos;t preview this PDF inline.</p>
            </object>
          )}
          <a
            href={`/api/attachments/${post.id}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 transition hover:bg-slate-100"
          >
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-white text-slate-600">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-800">{attachmentLabel}</p>
              <p className="text-sm text-slate-500">
                {attachmentSize ? `${attachmentSize} · ` : ""}Click to open or download
              </p>
            </div>
            <Paperclip className="h-5 w-5 text-slate-400" />
          </a>
        </div>
      )}

      {post.attachment && post.attachmentType === "link" && (
        <div className="mx-4 mb-3">
          <a
            href={post.attachment}
            target="_blank"
            rel="noreferrer"
            className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 transition hover:border-blue-300 hover:shadow-md"
          >
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <LinkIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-800">{post.linkTitle || "Link"}</p>
              {post.linkDescription && (
                <p className="truncate text-sm text-slate-500">{post.linkDescription}</p>
              )}
              <p className="mt-1 truncate text-xs text-slate-400">{post.attachment}</p>
            </div>
          </a>
        </div>
      )}

      {eventTitle && (
        <Link
          href={`/events/${post.eventId}`}
          className="mx-4 mb-3 flex items-center gap-3 overflow-hidden rounded-lg border border-blue-100 bg-blue-50/60 p-3 transition hover:bg-blue-50"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-blue-600 shadow-sm">
            <CalendarDays className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-brand">{eventTitle}</span>
            <span className="block text-xs text-slate-500">Open event page →</span>
          </span>
        </Link>
      )}

      <div className="flex items-center gap-2 px-4 pb-3">
        <ActionForm action={toggleLike} hideError>
          <input type="hidden" name="postId" value={post.id} />
          <button
            aria-label={liked ? "Unlike this post" : "Like this post"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-slate-50",
              liked ? "text-rose-500 bg-rose-50" : "text-slate-500",
            )}
          >
            <Heart className={cn("h-4 w-4", liked && "fill-rose-500")} />
            <span className="font-semibold">{likes}</span>
          </button>
        </ActionForm>
        <details>
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <MessageCircle className="h-4 w-4" />
            <span className="font-semibold">{comments.length}</span>
          </summary>
        </details>
        <ShareButton path={path} />
        <ActionForm action={toggleSave} className="ml-auto" hideError>
          <input type="hidden" name="postId" value={post.id} />
          <button
            aria-label={saved ? "Remove from saved posts" : "Save this post"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-slate-50",
              saved ? "text-brand bg-blue-50" : "text-slate-500",
            )}
          >
            <Bookmark className={cn("h-4 w-4", saved && "fill-blue-500 text-blue-500")} />
          </button>
        </ActionForm>
      </div>

      {comments.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
          {comments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-2.5">
              <Avatar name={comment.initials} src={comment.avatar} color={comment.color} size={28} />
              <div className="min-w-0 rounded-xl bg-white px-3 py-1.5 shadow-sm">
                <Link
                  href={`/profile/${comment.userId}`}
                  className="text-xs font-bold text-navy hover:underline"
                >
                  {comment.name}
                </Link>
                <div className="text-sm text-slate-700">{comment.content}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ActionForm
        action={addComment}
        resetOnSuccess
        className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-3"
      >
        <Avatar name={initials("You")} color={colorFor(meId)} size={28} />
        <input
          name="content"
          placeholder="Write a comment…"
          aria-label="Write a comment"
          className={cn(inputCls, "min-w-0 flex-1")}
          autoComplete="off"
          maxLength={500}
          required
        />
        <input type="hidden" name="postId" value={post.id} />
        <button
          type="submit"
          aria-label="Post comment"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand text-white transition hover:bg-blue-700"
        >
          <Send className="h-4 w-4" />
        </button>
      </ActionForm>
    </Card>
  );
}

function kindTone(kind: string): "slate" | "blue" | "green" | "amber" | "red" {
  if (kind === "announcement") return "blue";
  if (kind === "event") return "green";
  if (kind === "opportunity") return "amber";
  if (kind === "achievement") return "red";
  return "slate";
}
