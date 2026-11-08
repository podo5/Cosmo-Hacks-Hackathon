import { getCurrentUserId } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isConversationParticipant } from "@/lib/policy";

function safeName(value: string | undefined, fallback: string) {
  const cleaned = (value || fallback)
    .replace(/[\\/:*?"<>|\r\n]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * Serves a DM attachment through the app instead of handing the browser a
 * `data:` URL (Chrome blocks top-level navigation to those). The conversation
 * participant check keeps private attachments private.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const uid = await getCurrentUserId();
  if (!uid) return new Response("Not found", { status: 404 });

  const db = getDb();
  const message = db.messages.find((row) => row.id === id);
  if (!message?.attachment) return new Response("Not found", { status: 404 });

  const conversation = db.conversations.find((row) => row.id === message.conversationId);
  if (!conversation || !isConversationParticipant(conversation.participantIds, uid)) {
    return new Response("Not found", { status: 404 });
  }

  const comma = message.attachment.indexOf(",");
  if (!message.attachment.startsWith("data:") || comma < 0) {
    return new Response("Not found", { status: 404 });
  }

  const meta = message.attachment.slice(5, comma);
  const mime = message.attachmentMime || meta.split(";")[0] || "application/octet-stream";
  const bytes = Buffer.from(message.attachment.slice(comma + 1), "base64");
  const wantsInline = new URL(request.url).searchParams.get("inline") === "1";
  const inline = wantsInline && mime === "application/pdf";
  const fallback = message.attachmentType === "voice" ? "voice-message.webm" : "attachment";
  const filename = safeName(message.attachmentName, fallback);

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
