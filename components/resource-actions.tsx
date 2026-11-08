import { Bookmark, Download, ThumbsUp } from "lucide-react";
import { toggleBookmarkResource, toggleHelpfulResource } from "@/lib/actions";
import { cn } from "./ui";

/**
 * Downloads go through `/api/resource/[id]`, which records the download and
 * serves the file as an attachment. A plain link keeps this working even if
 * client JavaScript has not hydrated yet.
 */
export function ResourceDownloadButton({
  id,
  label = "Download",
  compact = false,
}: {
  id: string;
  label?: string;
  compact?: boolean;
}) {
  return (
    <a
      href={`/api/resource/${id}`}
      download
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-brand transition hover:bg-blue-50",
        compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-2 text-sm",
      )}
    >
      <Download className={compact ? "h-3 w-3" : "h-4 w-4"} />
      {label}
    </a>
  );
}

/** Plain server-action form: works before hydration, unlike an onClick handler. */
export function BookmarkButton({
  id,
  bookmarked,
  compact = false,
}: {
  id: string;
  bookmarked: boolean;
  compact?: boolean;
}) {
  return (
    <form action={toggleBookmarkResource}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-pressed={bookmarked}
        aria-label={bookmarked ? "Remove bookmark" : "Bookmark this resource"}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition",
          bookmarked
            ? "border-blue-200 bg-blue-50 text-brand"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-2 text-sm",
        )}
      >
        <Bookmark className={cn(compact ? "h-3 w-3" : "h-4 w-4", bookmarked && "fill-current")} />
        {bookmarked ? "Saved" : "Save"}
      </button>
    </form>
  );
}

/** Plain server-action form: works before hydration. */
export function HelpfulButton({
  id,
  helpful,
  count,
  compact = false,
}: {
  id: string;
  helpful: boolean;
  count: number;
  compact?: boolean;
}) {
  return (
    <form action={toggleHelpfulResource}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-pressed={helpful}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold transition",
          helpful
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
          compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-2 text-sm",
        )}
      >
        <ThumbsUp className={cn(compact ? "h-3 w-3" : "h-4 w-4", helpful && "fill-current")} />
        Helpful{count > 0 ? ` · ${count}` : ""}
      </button>
    </form>
  );
}
