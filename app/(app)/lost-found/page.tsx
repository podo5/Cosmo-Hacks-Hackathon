import Link from "next/link";
import { MapPin, Search, SearchCheck, SearchX } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { getDb, getUser } from "@/lib/db";
import { fmtDate, timeAgo } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  btnOutline,
  btnPrimary,
  cn,
  inputCls,
  selectCls,
} from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createLostFound, deleteLostFound, resolveLostFound } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tab?: string; q?: string }> };

export default async function LostFoundPage({ searchParams }: Props) {
  const db = getDb();
  const me = await requireMe(db);
  const { tab = "all", q = "" } = await searchParams;
  const query = q.trim().toLowerCase();

  const all = [...(db.lostFound || [])].sort(
    (a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.createdAt - a.createdAt,
  );
  let items = all;
  if (tab === "lost") items = items.filter((i) => i.kind === "lost");
  if (tab === "found") items = items.filter((i) => i.kind === "found");
  if (tab === "resolved") items = items.filter((i) => i.status === "resolved");
  if (query) {
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(query) ||
        i.description.toLowerCase().includes(query) ||
        i.location.toLowerCase().includes(query),
    );
  }

  const openCount = all.filter((i) => i.status === "open").length;
  const dateToday = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <SearchX className="h-6 w-6 text-brand" /> Lost &amp; Found
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Reunite students with their things. Post what you lost or found, then message to arrange a
            handover.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="amber">
            {all.filter((i) => i.kind === "lost" && i.status === "open").length} lost
          </Badge>
          <Badge tone="blue">
            {all.filter((i) => i.kind === "found" && i.status === "open").length} found
          </Badge>
          <Badge tone="green">{all.length - openCount} resolved</Badge>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 space-y-3 lg:order-1">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all", label: "All items" },
              { key: "lost", label: "Lost" },
              { key: "found", label: "Found" },
              { key: "resolved", label: "Resolved" },
            ].map((t) => (
              <Link
                key={t.key}
                href={`/lost-found?tab=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                  tab === t.key
                    ? "border-brand bg-brand text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                )}
              >
                {t.label}
              </Link>
            ))}
            <form action="/lost-found" method="get" className="relative ml-auto w-full sm:w-56">
              <input type="hidden" name="tab" value={tab} />
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                name="q"
                defaultValue={q}
                placeholder="Search items or places…"
                aria-label="Search lost and found"
                className={cn(inputCls, "py-2 pl-8 text-xs")}
              />
            </form>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={SearchCheck}
              title="No matching items"
              body="Try a different search or filter, or post a new listing."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((item) => {
                const author = getUser(db, item.userId);
                const mine = item.userId === me.user.id;
                return (
                  <Card
                    key={item.id}
                    className={cn("overflow-hidden", item.status === "resolved" && "opacity-75")}
                  >
                    {item.photo && (
                      <div className="h-36 w-full overflow-hidden bg-slate-100">
                        <img src={item.photo} alt={item.title} className="h-full w-full object-cover" />
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-center gap-2">
                        <Badge tone={item.kind === "lost" ? "amber" : "blue"}>
                          {item.kind === "lost" ? "Lost" : "Found"}
                        </Badge>
                        {item.status === "resolved" && <Badge tone="green">Resolved</Badge>}
                      </div>
                      <h2 className="mt-1.5 font-bold text-navy">{item.title}</h2>
                      <p className="mt-1 line-clamp-3 text-sm text-slate-600">{item.description}</p>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {item.location}
                        </span>
                        <span>·</span>
                        <span>{fmtDate(item.date)}</span>
                      </p>
                      {author && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          {item.kind === "lost" ? "Posted by" : "Found by"}{" "}
                          <Link
                            href={`/profile/${author.id}`}
                            className="font-semibold text-navy hover:underline"
                          >
                            {author.name}
                          </Link>{" "}
                          · {timeAgo(item.createdAt)}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {!mine && author && item.status === "open" && (
                          <Link
                            href={`/messages/new?to=${author.id}`}
                            className={cn(btnPrimary, "px-3 py-1.5 text-xs")}
                          >
                            Message {author.name.split(" ")[0]}
                          </Link>
                        )}
                        {(mine || me.council) && (
                          <ActionForm action={resolveLostFound}>
                            <input type="hidden" name="id" value={item.id} />
                            <button className={cn(btnOutline, "px-2.5 py-1 text-xs")}>
                              {item.status === "open" ? "Mark resolved" : "Re-open"}
                            </button>
                          </ActionForm>
                        )}
                        {mine && (
                          <ActionForm action={deleteLostFound} hideError>
                            <input type="hidden" name="id" value={item.id} />
                            <button className="ml-auto text-[11px] font-semibold text-slate-400 hover:text-rose-600">
                              Delete
                            </button>
                          </ActionForm>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <aside className="order-1 lg:order-2">
          <Card className="p-4 lg:sticky lg:top-20">
            <SectionTitle>Post a listing</SectionTitle>
            <ActionForm action={createLostFound} resetOnSuccess className="flex flex-col gap-2.5">
              <select name="kind" defaultValue="lost" className={cn(selectCls, "text-xs")}>
                <option value="lost">I lost something</option>
                <option value="found">I found something</option>
              </select>
              <input
                name="title"
                maxLength={120}
                placeholder="Item name (e.g. Blue water bottle)"
                className={cn(inputCls, "text-sm")}
                required
              />
              <textarea
                name="description"
                rows={3}
                maxLength={1000}
                placeholder="Describe it — colour, marks, contents…"
                className={cn(inputCls, "resize-none text-sm")}
                required
              />
              <input
                name="location"
                maxLength={120}
                placeholder="Where was it lost / found?"
                className={cn(inputCls, "text-sm")}
                required
              />
              <input
                name="date"
                type="date"
                defaultValue={dateToday}
                className={cn(inputCls, "text-xs")}
                aria-label="Date"
                required
              />
              <label className="text-[11px] font-bold text-slate-500" htmlFor="photo">
                Add a photo of the item (optional)
              </label>
              <input
                id="photo"
                name="photo"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="text-[11px] text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2.5 file:py-1.5 file:text-[11px] file:font-semibold file:text-brand"
              />
              <input
                name="photoUrl"
                type="url"
                placeholder="…or paste an https image link"
                className={cn(inputCls, "text-xs")}
              />
              <button className={cn(btnPrimary, "w-full")}>Publish listing</button>
              <p className="text-[10px] leading-relaxed text-slate-400">
                A photo helps other students recognise the item. Photos must be PNG, JPEG, WebP or GIF under 2
                MB. Never share personal contact details in the description — use chat instead.
              </p>
            </ActionForm>
          </Card>
        </aside>
      </div>
    </div>
  );
}
