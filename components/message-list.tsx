"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, FileText, Flag, Mic, MoreHorizontal, Paperclip, Square, Volume2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { formatBytes } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export type MessageItem = {
  id: string;
  mine: boolean;
  content: string;
  attachment?: string;
  attachmentType?: "image" | "file" | "voice";
  attachmentName?: string;
  attachmentSize?: number;
  attachmentMime?: string;
  read: boolean;
  createdAt: number;
};

type Props = {
  messages: MessageItem[];
  reportAction: (fd: FormData) => Promise<ActionResult | void>;
  /** Sender's voice signature, used to read incoming messages aloud. */
  voice?: { pitch: number; rate: number };
  senderName?: string;
};

function dayKey(timestamp: number) {
  return new Date(timestamp).toDateString();
}

function fmtDay(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function MessageList({ messages, reportAction, voice, senderName }: Props) {
  const endRef = useRef<HTMLDivElement>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function toggleListen(message: MessageItem) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === message.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message.content);
    const params = voice ?? { pitch: 1, rate: 1 };
    utterance.pitch = params.pitch;
    utterance.rate = params.rate;
    utterance.onend = () => setSpeakingId((current) => (current === message.id ? null : current));
    utterance.onerror = () => setSpeakingId((current) => (current === message.id ? null : current));
    setSpeakingId(message.id);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div
      className="flex-1 space-y-2.5 overflow-y-auto pr-1"
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
    >
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const showDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
        return (
          <div key={message.id}>
            {showDay && (
              <div className="my-3 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                  {fmtDay(message.createdAt)}
                </span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            )}
            <div className={`group flex items-end gap-1 ${message.mine ? "justify-end" : "justify-start"}`}>
              {!message.mine && (
                <details className="relative mb-1">
                  <summary
                    className="grid h-6 w-6 cursor-pointer list-none place-items-center rounded-full text-slate-300 opacity-0 transition hover:bg-slate-100 hover:text-slate-500 focus-visible:opacity-100 group-hover:opacity-100 [&::-webkit-details-marker]:hidden"
                    aria-label="Message actions"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </summary>
                  <div className="absolute bottom-7 left-0 z-20 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                    <ActionForm action={reportAction}>
                      <input type="hidden" name="messageId" value={message.id} />
                      <button className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50">
                        <Flag className="h-3.5 w-3.5" /> Report message
                      </button>
                    </ActionForm>
                  </div>
                </details>
              )}

              <div
                className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                  message.mine
                    ? "rounded-br-md bg-blue-600 text-white"
                    : "rounded-bl-md bg-slate-100 text-slate-900"
                }`}
              >
                {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}

                {!message.mine && message.content && (
                  <button
                    type="button"
                    onClick={() => toggleListen(message)}
                    aria-label={
                      speakingId === message.id
                        ? "Stop reading this message aloud"
                        : `Listen to ${senderName ?? "this message"}`
                    }
                    className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    {speakingId === message.id ? (
                      <Square className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                    )}
                    {speakingId === message.id ? "Stop" : "Listen"}
                  </button>
                )}

                {message.attachment && message.attachmentType === "image" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={message.attachment}
                    alt={message.attachmentName || "Shared photo"}
                    className="mt-2 max-h-72 max-w-full rounded-xl object-cover"
                    loading="lazy"
                  />
                )}

                {message.attachment && message.attachmentType === "voice" && (
                  <div className={`mt-1.5 ${message.content ? "pt-1" : ""}`}>
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-80">
                      <Mic className="h-3.5 w-3.5" /> Voice message
                    </div>
                    <audio
                      controls
                      src={message.attachment}
                      className="h-9 w-56 max-w-full"
                      aria-label="Voice message"
                    />
                  </div>
                )}

                {message.attachment && message.attachmentType === "file" && (
                  <div className="mt-2">
                    {message.attachmentMime === "application/pdf" && (
                      <object
                        data={`/api/attachments/${message.id}?inline=1`}
                        type="application/pdf"
                        className="mb-1.5 h-48 w-64 max-w-full rounded-lg bg-white"
                        aria-label={`Preview of ${message.attachmentName || "PDF"}`}
                      >
                        <span className="text-xs">PDF preview unavailable.</span>
                      </object>
                    )}
                    <a
                      href={`/api/attachments/${message.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs underline ${
                        message.mine ? "bg-white/15" : "bg-white"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 truncate">
                        {message.attachmentName || "Attachment"}
                        {message.attachmentSize ? ` · ${formatBytes(message.attachmentSize)}` : ""}
                      </span>
                      <Paperclip className="ml-auto h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                  </div>
                )}

                <div
                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                    message.mine ? "text-blue-100/90" : "text-slate-400"
                  }`}
                >
                  {new Date(message.createdAt).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                  {message.mine && (
                    <CheckCheck
                      className={`h-3 w-3 ${message.read ? "text-cyan-200" : "opacity-60"}`}
                      aria-label={message.read ? "Read" : "Sent"}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}
