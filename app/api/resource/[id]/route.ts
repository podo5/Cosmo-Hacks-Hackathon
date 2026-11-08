import { getCurrentUserId } from "@/lib/auth";
import { getDb, nid, touch } from "@/lib/db";

function safeName(value: string | undefined, fallback: string) {
  const cleaned = (value || fallback)
    .replace(/[\\/:*?"<>|\r\n]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

/**
 * Records a Knowledge Exchange download and serves the file in one request.
 * Uploaded resources are stored as `data:` URLs, which Chrome blocks for
 * top-level navigation — streaming them here gives the browser a normal
 * attachment download without relying on client JavaScript.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const uid = await getCurrentUserId();
  if (!uid) return new Response("Not found", { status: 404 });

  const db = getDb();
  const resource = (db.resources || []).find((row) => row.id === id && row.status === "active");
  if (!resource) return new Response("Not found", { status: 404 });

  if (!db.resourceDownloads) db.resourceDownloads = [];
  const already = db.resourceDownloads.some((row) => row.resourceId === id && row.userId === uid);
  if (!already) {
    db.resourceDownloads.push({ id: nid("rd"), resourceId: id, userId: uid, createdAt: Date.now() });
    resource.downloads = (resource.downloads ?? 0) + 1;
    touch();
  }

  const fallback = resource.category === "solved-papers" ? "solved-paper" : "resource";

  // Seeded resources point at remote images; send the browser straight to them.
  // Only a plain https URL is allowed, so a stored value can never become an
  // open redirect to javascript:, file: or a credentialed URL.
  if (resource.fileUrl.startsWith("http")) {
    try {
      const target = new URL(resource.fileUrl);
      if (target.protocol === "https:" && !target.username && !target.password) {
        return Response.redirect(target.toString(), 302);
      }
    } catch {}
    return new Response("Not found", { status: 404 });
  }

  const comma = resource.fileUrl.indexOf(",");
  if (!resource.fileUrl.startsWith("data:") || comma < 0) {
    return new Response("Not found", { status: 404 });
  }

  const meta = resource.fileUrl.slice(5, comma);
  const mime = resource.fileMime || meta.split(";")[0] || "application/octet-stream";
  const bytes = Buffer.from(resource.fileUrl.slice(comma + 1), meta.includes(";base64") ? "base64" : "utf8");
  const filename = safeName(resource.fileName, fallback);

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
