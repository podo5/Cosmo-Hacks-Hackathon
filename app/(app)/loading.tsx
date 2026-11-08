export default function AppLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="flex flex-col gap-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">
          <div className="flex flex-col gap-3">
            <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
          <div className="hidden flex-col gap-3 lg:flex">
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading page content</span>
    </div>
  );
}
