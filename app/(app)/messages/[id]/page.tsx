import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCheck, Lock, ShieldAlert } from "lucide-react";
import { getDb } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { isBlockedBy, isConversationParticipant } from "@/lib/policy";
import { sendMessage, markAllMessagesRead, reportMessage } from "@/lib/actions";
import { Avatar } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import AutoRefresh from "@/components/auto-refresh";
import { MessageComposer } from "@/components/message-composer";
import { MessageList, type MessageItem } from "@/components/message-list";
import { colorFor, initials } from "@/lib/format";
import { voiceParamsFor } from "@/lib/voice";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const me = await requireMe(db);

  const conversation = (db.conversations || []).find((c) => c.id === id);
  // Private chats are only readable by their participants, even by URL.
  if (!conversation || !isConversationParticipant(conversation.participantIds, me.user.id)) {
    notFound();
  }

  const otherId = conversation.participantIds.find((uid) => uid !== me.user.id) ?? "";
  const other = db.users.find((u) => u.id === otherId);
  if (!other) notFound();

  const rawMessages = (db.messages || [])
    .filter((m) => m.conversationId === id)
    .sort((a, b) => a.createdAt - b.createdAt);

  const messages: MessageItem[] = rawMessages.map((m) => ({
    id: m.id,
    mine: m.senderId === me.user.id,
    content: m.content,
    attachment: m.attachment,
    attachmentType: m.attachmentType,
    attachmentName: m.attachmentName,
    attachmentSize: m.attachmentSize,
    attachmentMime: m.attachmentMime,
    read: m.read,
    createdAt: m.createdAt,
  }));

  const blockedByThem = isBlockedBy(db.blocked, otherId, me.user.id);
  const iBlockedThem = isBlockedBy(db.blocked, me.user.id, otherId);

  return (
    <div className="mx-auto flex h-[calc(100dvh-8rem)] max-w-2xl flex-col px-4 py-6">
      <AutoRefresh interval={4000} />

      <div className="mb-4 flex items-center gap-3 border-b border-slate-200 pb-3">
        <Link href="/messages" className="rounded-lg p-2 hover:bg-slate-100" aria-label="Back to messages">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar name={initials(other.name)} src={other.avatar} color={colorFor(other.name)} size={40} />
        <div>
          <Link href={`/profile/${other.id}`} className="font-bold text-navy hover:underline">
            {other.name}
          </Link>
          <div className="text-xs text-slate-400">{other.grade} · private chat</div>
        </div>
        <ActionForm action={markAllMessagesRead} className="ml-auto">
          <input type="hidden" name="conversationId" value={id} />
          <input type="hidden" name="redirectTo" value={`/messages/${id}`} />
          <button
            type="submit"
            className="flex items-center gap-1 text-xs font-semibold text-blue-600 transition hover:text-blue-500"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark read
          </button>
        </ActionForm>
      </div>

      {messages.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-center text-sm text-slate-400">No messages yet. Say hello! 👋</p>
        </div>
      ) : (
        <MessageList
          messages={messages}
          reportAction={reportMessage}
          voice={voiceParamsFor(other)}
          senderName={`${other.name.split(" ")[0]}'s message`}
        />
      )}

      {blockedByThem || iBlockedThem ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>
            {iBlockedThem
              ? "You blocked this user. Unblock them from their profile to message again."
              : "This user has blocked you, so you can't send new messages."}
          </span>
        </div>
      ) : (
        <div className="pt-2">
          <MessageComposer recipientId={otherId} action={sendMessage} />
        </div>
      )}

      <p className="mt-2 flex items-center justify-center gap-1 text-xs text-slate-400">
        <Lock className="h-3 w-3" /> Messages are private between you and the recipient.
      </p>
    </div>
  );
}
