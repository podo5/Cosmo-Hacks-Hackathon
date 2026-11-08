"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Send, Paperclip, X } from "lucide-react";
import type { ActionResult } from "@/lib/types";
import { formatBytes } from "@/lib/validation";

type Props = {
  recipientId: string;
  action: (fd: FormData) => Promise<ActionResult | void>;
};

const MAX_FILE = 6 * 1024 * 1024;

function clock(total: number) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function MessageComposer({ recipientId, action }: Props) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [voice, setVoice] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
      stopTimer();
      stopTracks();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") recorder.stop();
    };
  }, []);

  function stopRecording() {
    stopTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorderRef.current = null;
    setRecording(false);
  }

  async function startRecording() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Voice recording isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const data = String(reader.result ?? "");
          if (data) {
            setVoice(data);
            setFileName("");
            setFileSize(blob.size);
          }
        };
        reader.readAsDataURL(blob);
        stopTracks();
      };
      recorder.start();
      recorderRef.current = recorder;
      // A new voice note replaces any file that was staged earlier.
      if (inputRef.current) inputRef.current.value = "";
      setVoice("");
      setFileName("");
      setFileSize(0);
      setSeconds(0);
      secondsRef.current = 0;
      setRecording(true);
      timerRef.current = setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= 120) stopRecording();
      }, 1000);
    } catch {
      setError("Microphone permission was blocked. Allow mic access in your browser settings and try again.");
      stopTracks();
      setRecording(false);
    }
  }

  function clearAttachment() {
    setVoice("");
    setFileName("");
    setFileSize(0);
    setError("");
    stopRecording();
    if (inputRef.current) inputRef.current.value = "";
  }

  function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setFileName("");
      setFileSize(0);
      return;
    }
    if (file.size > MAX_FILE) {
      setError(`That file is ${formatBytes(file.size)}. The limit is 6 MB.`);
      event.target.value = "";
      setFileName("");
      setFileSize(0);
      return;
    }
    if (file.type === "image/svg+xml" || file.type === "text/html") {
      setError("SVG and HTML files aren't allowed for safety reasons.");
      event.target.value = "";
      setFileName("");
      setFileSize(0);
      return;
    }
    setError("");
    setFileName(file.name);
    setFileSize(file.size);
    setVoice("");
  }

  async function submit(fd: FormData) {
    const content = String(fd.get("content") ?? "").trim();
    if (!content && !voice && !fileName) {
      setError("Type a message or attach something.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const result = await action(fd);
      if (result && !result.ok) {
        setError(result.error ?? "Message could not be sent.");
        return;
      }
      clearAttachment();
      formRef.current?.reset();
    } catch {
      setError("Message could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const hasAttachment = Boolean(voice || fileName);

  return (
    <div className="space-y-2">
      <form ref={formRef} action={submit} className="flex items-center gap-2">
        <input type="hidden" name="recipientId" value={recipientId} />
        <input type="hidden" name="attachment" value={voice} />
        <input type="hidden" name="attachmentType" value={voice ? "voice" : "file"} />

        {!recording && (
          <label
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500 transition hover:bg-slate-100"
            title="Attach a photo or file"
          >
            <Paperclip className="h-5 w-5" />
            <span className="sr-only">Attach a photo or file</span>
            <input
              ref={inputRef}
              type="file"
              name="attachmentFile"
              className="hidden"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,audio/webm,audio/ogg,audio/mpeg,audio/mp4,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
              onChange={onPickFile}
            />
          </label>
        )}

        {recording ? (
          <div className="flex flex-1 items-center gap-3 rounded-full border border-rose-200 bg-rose-50 px-4 py-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
            </span>
            <span className="text-sm font-semibold text-rose-600">Recording {clock(seconds)}</span>
            <div className="flex flex-1 items-end gap-0.5 overflow-hidden" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, index) => (
                <span
                  key={index}
                  className="w-1 rounded-full bg-rose-400"
                  style={{ height: `${6 + ((index * 7) % 16)}px` }}
                />
              ))}
            </div>
          </div>
        ) : (
          <input
            name="content"
            maxLength={2000}
            placeholder={voice ? "Add a caption (optional)..." : "Type a message..."}
            aria-label="Message"
            className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        )}

        {recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-600 text-white transition hover:bg-rose-500"
            aria-label="Stop recording"
          >
            <Square className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100"
            aria-label="Record a voice message"
          >
            <Mic className="h-5 w-5" />
          </button>
        )}

        <button
          type="submit"
          disabled={sending}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600 text-white transition hover:bg-blue-500 disabled:opacity-50"
          aria-label="Send message"
        >
          {sending ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>

      {voice && !recording && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-3 py-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-blue-600 text-white">
            <Mic className="h-4 w-4" />
          </span>
          <audio controls src={voice} className="h-8 min-w-0 flex-1" aria-label="Voice message preview" />
          <button
            type="button"
            onClick={clearAttachment}
            className="grid h-7 w-7 place-items-center rounded-full text-slate-500 transition hover:bg-white"
            aria-label="Discard voice message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {fileName && !recording && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">
          <Paperclip className="h-3.5 w-3.5" />
          <span className="truncate">
            {fileName} · {formatBytes(fileSize)}
          </span>
          <button
            type="button"
            onClick={clearAttachment}
            className="ml-auto text-slate-400 hover:text-slate-700"
            aria-label="Remove attachment"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="px-2 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
      {hasAttachment && !error && (
        <p className="px-2 text-[11px] text-slate-400">
          {voice ? "Voice note ready — press send." : "Attachment ready — press send."}
        </p>
      )}
    </div>
  );
}
