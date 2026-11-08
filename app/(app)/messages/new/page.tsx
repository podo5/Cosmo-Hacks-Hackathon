import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Send, ShieldAlert } from "lucide-react";
import { getDb } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { isBlockedEitherWay } from "@/lib/policy";
import { sendMessage } from "@/lib/actions";
import { Avatar, btnPrimary } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { colorFor, initials } from "@/lib/format";

export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  const db = getDb();
  const me = await requireMe(db);

  const recipient = db.users.find((u) => u.id === to);
  if (!recipient) notFound();
  if (recipient.id === me.user.id) notFound();

  const blocked = isBlockedEitherWay(db.blocked, me.user.id, recipient.id);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/messages" className="rounded-lg p-2 hover:bg-slate-100" aria-label="Back to messages">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar
          name={initials(recipient.name)}
          src={recipient.avatar}
          color={colorFor(recipient.name)}
          size={36}
        />
        <div>
          <div className="font-bold">{recipient.name}</div>
          <div className="text-xs text-slate-400">{recipient.grade}</div>
        </div>
      </div>

      {blocked ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>You can&apos;t message this user because one of you has blocked the other.</span>
        </div>
      ) : (
        <ActionForm action={sendMessage} resetOnSuccess className="space-y-4">
          <input type="hidden" name="recipientId" value={recipient.id} />
          <textarea
            name="content"
            placeholder="Type your message..."
            aria-label="Message"
            rows={4}
            maxLength={2000}
            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            required
          />
          <button type="submit" className={btnPrimary}>
            <Send className="h-4 w-4" /> Send message
          </button>
        </ActionForm>
      )}
    </div>
  );
}
