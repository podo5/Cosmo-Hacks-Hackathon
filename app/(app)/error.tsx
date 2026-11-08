"use client";

import { RefreshCw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-lg py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-extrabold text-navy">This page could not load</p>
        <p className="mt-1 text-sm text-slate-500">
          Your session is fine — the page hit an error. Try again, or go back to the feed.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
          <a
            href="/home"
            className="inline-flex rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Back to feed
          </a>
        </div>
        {error.digest && <p className="mt-3 text-[11px] text-slate-400">Reference: {error.digest}</p>}
      </div>
    </div>
  );
}
