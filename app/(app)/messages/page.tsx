import Link from "next/link";
import { CheckCheck, MessageSquare, Search } from "lucide-react";
import { getDb } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { isBlockedEitherWay } from "@/lib/policy";
import { markAllConversationsRead } from "@/lib/actions";
import { Avatar, EmptyState } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { colorFor, initials } from "@/lib/format";

export default async function MessagesPage() {
  const db = getDb();
  const me = await requireMe(db);

  const conversations = (db.conversations || [])
    .filter((c) => c.participantIds.includes(me.user.id))
    .sort((a, b) => b.lastMessageAt - a.lastMessageAt);
  const otherUsers = db.users.filter(
    (u) => u.id !== me.user.id && !isBlockedEitherWay(db.blocked, me.user.id, u.id),
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <MessageSquare className="h-6 w-6" /> Messages
        </h1>
        {conversations.length > 0 && (
          <ActionForm action={markAllConversationsRead}>
            <button
              type="submit"
              className="flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:text-blue-500"
            >
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </button>
          </ActionForm>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Conversations</h2>
          {conversations.length === 0 && (
            <EmptyState
              icon={MessageSquare}
              title="No conversations yet"
              body="Pick a classmate on the right to start a private chat."
            />
          )}
          {conversations.map((conversation) => {
            const otherId = conversation.participantIds.find((id) => id !== me.user.id);
            const other = db.users.find((u) => u.id === otherId);
            const msgs = (db.messages || []).filter((m) => m.conversationId === conversation.id);
            const lastMessage = msgs[msgs.length - 1];
            const unread = msgs.filter((m) => m.senderId !== me.user.id && !m.read).length;
            return (
              <Link
                key={conversation.id}
                href={`/messages/${conversation.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-3 transition hover:border-blue-300"
              >
                <div className="flex items-center gap-3">
                  <Avatar
                    name={initials(other?.name || "?")}
                    src={other?.avatar}
                    color={colorFor(other?.name || "?")}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{other?.name || "Unknown"}</div>
                    <div className="truncate text-xs text-slate-400">
                      {lastMessage?.content ||
                        (lastMessage?.attachmentType === "voice"
                          ? "🎤 Voice message"
                          : lastMessage?.attachmentType === "image"
                            ? "📷 Photo"
                            : lastMessage?.attachment
                              ? `📎 ${lastMessage.attachmentName ?? "Attachment"}`
                              : "No messages yet")}
                    </div>
                  </div>
                  {unread > 0 && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                      {unread}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        <div>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-400">
            <Search className="h-3.5 w-3.5" /> Start a new chat
          </h2>
          <div className="space-y-1">
            {otherUsers.map((user) => {
              const blocked = isBlockedEitherWay(db.blocked, me.user.id, user.id);
              if (blocked) return null;
              return (
                <Link
                  key={user.id}
                  href={`/messages/new?to=${user.id}`}
                  className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-slate-100"
                >
                  <Avatar
                    name={initials(user.name)}
                    src={user.avatar}
                    color={colorFor(user.name)}
                    size={32}
                  />
                  <div>
                    <div className="text-sm font-semibold">{user.name}</div>
                    <div className="text-xs text-slate-400">{user.grade}</div>
                  </div>
                </Link>
              );
            })}
            {otherUsers.length === 0 && (
              <p className="text-sm text-slate-400">No classmates available to message right now.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
