"use client";

import { useState, useTransition } from "react";
import { markAllMessagesRead, markAllConversationsRead } from "@/lib/actions";
import { CheckCheck } from "lucide-react";

export function MarkAllReadButton({ conversationId }: { conversationId?: string }) {
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);

  const handleClick = () => {
    startTransition(async () => {
      const fd = new FormData();
      if (conversationId) {
        fd.append("conversationId", conversationId);
        await markAllMessagesRead(fd);
      } else {
        await markAllConversationsRead();
      }
      setDone(true);
      // Force reload after action
      window.location.reload();
    });
  };

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      className="flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-500 transition disabled:opacity-50"
    >
      <CheckCheck className="h-4 w-4" />
      {isPending ? "Marking..." : done ? "Done!" : conversationId ? "Mark read" : "Mark all as read"}
    </button>
  );
}
