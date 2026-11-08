import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function RootNotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-navy text-white">
          <GraduationCap className="h-6 w-6" />
        </span>
        <p className="mt-3 text-lg font-extrabold text-navy">Page not found</p>
        <p className="mt-1 text-sm text-slate-500">
          That link does not exist, or the item was removed. Head back to campus.
        </p>
        <Link
          href="/home"
          className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Go to the feed
        </Link>
      </div>
    </div>
  );
}
