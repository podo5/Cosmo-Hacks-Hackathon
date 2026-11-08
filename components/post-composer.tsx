"use client";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, Link as LinkIcon, Send, X } from "lucide-react";
import { btnPrimary, inputCls, selectCls } from "@/components/ui";
import type { ActionResult } from "@/lib/types";
import { formatBytes } from "@/lib/validation";

type OrgOption = { id: string; name: string };

type Props = {
  action: (fd: FormData) => Promise<ActionResult | void>;
  meFirstName: string;
  canAnnounce: boolean;
  myOrgs: OrgOption[];
};

type Attachment =
  { type: "image"; file: File; preview: string; name: string } | { type: "file"; file: File; name: string };

const MAX_FILE = 8 * 1024 * 1024;

export function PostComposer({ action, meFirstName, canAnnounce, myOrgs }: Props) {
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkDescription, setLinkDescription] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function reset() {
    setAttachment(null);
    setLinkMode(false);
    setLinkUrl("");
    setLinkTitle("");
    setLinkDescription("");
    setError("");
    if (fileRef.current) fileRef.current.value = "";
    formRef.current?.reset();
  }

  function openPicker(kind: "image" | "file") {
    const input = fileRef.current;
    if (!input) return;
    input.accept =
      kind === "image"
        ? "image/png,image/jpeg,image/webp,image/gif"
        : ".pdf,.doc,.docx,.txt,.zip,.ppt,.pptx,.xls,.xlsx";
    input.click();
  }

  function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE) {
      setError(`That file is ${formatBytes(file.size)}. The limit is 8 MB.`);
      event.target.value = "";
      return;
    }
    if (file.type === "image/svg+xml" || file.type === "text/html") {
      setError("SVG and HTML files aren't allowed for safety reasons.");
      event.target.value = "";
      return;
    }
    setError("");
    setLinkMode(false);
    setAttachment(
      file.type.startsWith("image/")
        ? { type: "image", file, preview: URL.createObjectURL(file), name: file.name }
        : { type: "file", file, name: file.name },
    );
  }

  function useLink() {
    setLinkMode(true);
    if (fileRef.current) fileRef.current.value = "";
    setAttachment(null);
  }

  const attachmentType = attachment?.type ?? (linkMode && linkUrl.trim() ? "link" : "");
  const hiddenAttachment = linkMode ? linkUrl.trim() : "";

  async function submit(fd: FormData) {
    const content = String(fd.get("content") ?? "").trim();
    const link = linkMode ? linkUrl.trim() : "";
    if (!content && !attachment && !link) {
      setError("Write something or attach a photo, file or link.");
      return;
    }
    if (link && !/^https?:\/\//i.test(link)) {
      setError("Links must start with http:// or https://.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const result = await action(fd);
      if (result && !result.ok) {
        setError(result.error ?? "Your post could not be published.");
        return;
      }
      reset();
    } catch {
      setError("Your post could not be published. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form ref={formRef} action={submit} className="flex flex-col gap-3">
      <textarea
        name="content"
        rows={2}
        maxLength={2000}
        placeholder={`What's happening on campus, ${meFirstName}?`}
        className={`${inputCls} resize-none placeholder:text-slate-400`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <select name="kind" defaultValue="general" className={`${selectCls} w-auto`} aria-label="Post type">
          <option value="general">General post</option>
          <option value="opportunity">Opportunity</option>
          <option value="achievement">Achievement</option>
          {canAnnounce && <option value="announcement">Official announcement</option>}
        </select>

        {myOrgs.length > 0 && (
          <select name="asOrg" defaultValue="" className={`${selectCls} w-auto`} aria-label="Post as">
            <option value="">Post as myself</option>
            {myOrgs.map((org) => (
              <option key={org.id} value={org.id}>
                Post as {org.name}
              </option>
            ))}
          </select>
        )}

        {canAnnounce && (
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input type="checkbox" name="official" className="rounded" /> Official badge
          </label>
        )}

        <button type="submit" disabled={sending} className={`${btnPrimary} ml-auto px-5`}>
          {sending ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Publish
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Attach</span>

        <button
          type="button"
          onClick={() => openPicker("image")}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          aria-label="Attach a photo"
        >
          <ImageIcon className="h-4 w-4 text-blue-600" /> Photo
        </button>

        <button
          type="button"
          onClick={() => openPicker("file")}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
          aria-label="Attach a document"
        >
          <FileText className="h-4 w-4 text-violet-600" /> File
        </button>

        <input ref={fileRef} type="file" name="attachmentFile" className="hidden" onChange={onPickFile} />

        <button
          type="button"
          onClick={useLink}
          aria-label="Attach a link"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition hover:bg-slate-100 ${
            linkMode ? "bg-blue-50 text-blue-700" : "text-slate-600"
          }`}
        >
          <LinkIcon className="h-4 w-4 text-emerald-600" /> Link
        </button>

        <span className="ml-auto text-[11px] text-slate-400">Up to 8 MB per file</span>
      </div>

      {linkMode && !attachment && (
        <div className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 sm:grid-cols-2">
          <input
            type="url"
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder="https://example.com/article"
            aria-label="Link URL"
            className={`${inputCls} sm:col-span-2`}
          />
          <input
            type="text"
            value={linkTitle}
            onChange={(event) => setLinkTitle(event.target.value)}
            placeholder="Link title (optional)"
            maxLength={120}
            aria-label="Link title"
            className={inputCls}
          />
          <input
            type="text"
            value={linkDescription}
            onChange={(event) => setLinkDescription(event.target.value)}
            placeholder="Short description (optional)"
            maxLength={300}
            aria-label="Link description"
            className={inputCls}
          />
          <div className="flex items-center gap-2 sm:col-span-2">
            <a
              href={linkUrl || "#"}
              target="_blank"
              rel="noreferrer"
              className={`text-xs font-semibold ${
                linkUrl ? "text-emerald-700 hover:underline" : "pointer-events-none text-slate-400"
              }`}
            >
              Preview link
            </a>
            <button
              type="button"
              onClick={() => {
                setLinkMode(false);
                setLinkUrl("");
                setLinkTitle("");
                setLinkDescription("");
              }}
              className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
              aria-label="Remove link"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {attachment?.type === "image" && (
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={attachment.preview} alt={attachment.name} className="max-h-52 w-full object-cover" />
          <button
            type="button"
            onClick={() => {
              setAttachment(null);
              if (fileRef.current) fileRef.current.value = "";
            }}
            className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
            aria-label="Remove image"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="truncate px-3 py-1.5 text-[11px] text-slate-500">
            {attachment.name} · {formatBytes(attachment.file.size)}
          </p>
        </div>
      )}

      {attachment?.type === "file" && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <FileText className="h-5 w-5 text-violet-600" />
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
            {attachment.name} · {formatBytes(attachment.file.size)}
          </span>
          <button
            type="button"
            onClick={() => {
              setAttachment(null);
              if (fileRef.current) fileRef.current.value = "";
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            aria-label="Remove file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      <input type="hidden" name="attachmentType" value={attachmentType} />
      <input type="hidden" name="attachment" value={hiddenAttachment} />
      <input type="hidden" name="linkTitle" value={linkMode ? linkTitle : ""} />
      <input type="hidden" name="linkDescription" value={linkMode ? linkDescription : ""} />
    </form>
  );
}
