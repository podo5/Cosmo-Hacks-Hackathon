"use client";

import { RefreshCw } from "lucide-react";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-extrabold text-navy">Something went wrong</p>
        <p className="mt-1 text-sm text-slate-500">
          Sorum hit an unexpected error. You can try again without losing your place.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
        {error.digest && <p className="mt-3 text-[11px] text-slate-400">Reference: {error.digest}</p>}
      </div>
    </div>
  );
}
