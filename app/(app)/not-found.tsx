import Link from "next/link";
import { Compass } from "lucide-react";

export default function AppNotFound() {
  return (
    <div className="mx-auto w-full max-w-lg py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
          <Compass className="h-6 w-6" />
        </span>
        <p className="mt-3 text-lg font-extrabold text-navy">We couldn&apos;t find that</p>
        <p className="mt-1 text-sm text-slate-500">
          The page may have been removed, or the link is wrong. Everything else is still here.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link
            href="/home"
            className="inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Back to feed
          </Link>
          <Link
            href="/search"
            className="inline-flex rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Search Sorum
          </Link>
        </div>
      </div>
    </div>
  );
}
