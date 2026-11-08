/**
 * Shared input rules for the demo. These are used by server actions so the
 * client can never bypass them, and by the small vitest suite in lib/policy.test.ts.
 */

export const LIMITS = {
  post: 2000,
  comment: 500,
  message: 2000,
  title: 120,
  bio: 500,
  suggestion: 2000,
  linkTitle: 120,
  linkDescription: 300,
  response: 300,
  teamMessage: 500,
  listItem: 60,
  listItems: 20,
  feedbackBody: 1500,
  serviceDescription: 1000,
  location: 120,
  note: 300,
} as const;

export const MAX_POST_UPLOAD = 8 * 1024 * 1024;
export const MAX_MESSAGE_UPLOAD = 6 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 500 * 1024;
export const MAX_SERVICE_IMAGE = 2 * 1024 * 1024;

/**
 * Explicit allowlist. image/svg+xml and text/html are deliberately absent:
 * both can execute script when opened from a data URL.
 */
export const ALLOWED_UPLOAD_MIME = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/mp4",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
] as const;

export type AllowedMime = (typeof ALLOWED_UPLOAD_MIME)[number];

export const IMAGE_MIME = new Set<string>(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export const AUDIO_MIME = new Set<string>(["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4"]);

/** Data URLs produced by MediaRecorder carry parameters, e.g. `;codecs=opus`. */
export const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp|gif)(?:;[^,;]+)*;base64,/i;
export const VOICE_DATA_URL = /^data:audio\/(webm|ogg|mpeg|mp4)(?:;[^,;]+)*;base64,/i;
export const PDF_DATA_URL = /^data:application\/pdf(?:;[^,;]+)*;base64,/i;

/** MIME type from a data URL, ignoring parameters and the base64 payload. */
export function dataUrlMime(value: string): string {
  if (!value.startsWith("data:")) return "";
  const comma = value.indexOf(",");
  const meta = value.slice(5, comma < 0 ? undefined : comma);
  return (meta.split(";")[0] ?? "").toLowerCase();
}

export function isAllowedMime(type: string): type is AllowedMime {
  return (ALLOWED_UPLOAD_MIME as readonly string[]).includes(type);
}

/** Trim, coerce and cap free text. Always returns a string. */
export function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, max);
}

/** Trim + cap one entry of a comma-separated list. */
export function cleanList(value: unknown, maxItem = LIMITS.listItem, maxItems = LIMITS.listItems): string[] {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim().slice(0, maxItem))
    .filter(Boolean)
    .slice(0, maxItems);
}

export type UploadCheck = { ok: true; type: AllowedMime } | { ok: false; error: string };

/** Knowledge Exchange accepts PDFs and raster images only. */
export const RESOURCE_MIME = new Set<string>([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

/**
 * Browsers report a MIME type from the file extension, which is trivial to
 * spoof. Check the first bytes so a renamed HTML or executable file cannot be
 * stored as an image or PDF. Returns null when the signature isn't recognised.
 */
export function sniffBinaryMime(buffer: Buffer): string | null {
  const head = buffer.subarray(0, 1024);
  if (head.includes(Buffer.from("%PDF-"))) {
    return "application/pdf";
  }
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer.subarray(1, 4).toString("latin1") === "PNG") {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.subarray(0, 6).toString("latin1"))) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("latin1") === "RIFF" &&
    buffer.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function validateUploadMeta(size: number, type: string, maxBytes: number): UploadCheck {
  if (!size) return { ok: false, error: "The chosen file is empty." };
  if (size > maxBytes) {
    return {
      ok: false,
      error: `That file is ${formatBytes(size)}. The limit is ${formatBytes(maxBytes)}.`,
    };
  }
  if (type === "image/svg+xml" || type === "text/html") {
    return { ok: false, error: "SVG and HTML files are not allowed for safety reasons." };
  }
  if (!isAllowedMime(type)) {
    return {
      ok: false,
      error: "That file type isn't supported. Use an image, PDF, audio, text or office document.",
    };
  }
  return { ok: true, type };
}

export type LinkCheck = { ok: true; url: string } | { ok: false; error: string };

export function validateHttpUrl(raw: unknown): LinkCheck {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: false, error: "Enter a link first." };
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: "Links must start with http:// or https://." };
    }
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, error: "That doesn't look like a valid link." };
  }
}

const DATA_IMAGE = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i;

export function validateAvatar(raw: unknown): LinkCheck {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: false, error: "Enter a photo URL first." };
  if (value.startsWith("https://")) return { ok: true, url: value };
  if (value.startsWith("data:")) {
    if (!DATA_IMAGE.test(value)) {
      return { ok: false, error: "Only PNG, JPEG or WebP data images are allowed." };
    }
    // Base64 size is roughly 4/3 of the byte size.
    const bytes = Math.floor((value.length - value.indexOf(",") - 1) * 0.75);
    if (bytes > MAX_AVATAR_BYTES) {
      return { ok: false, error: `Profile photos must be smaller than ${formatBytes(MAX_AVATAR_BYTES)}.` };
    }
    return { ok: true, url: value };
  }
  return { ok: false, error: "Profile photos must be an https:// URL or an uploaded image." };
}

const DATA_SERVICE_IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i;

/**
 * Photos for marketplace / lost-and-found listings are optional. Accept a
 * safe https image URL or an uploaded raster image data URL, never SVG/HTML.
 * The upload path already validates the MIME type; this guards the URL field.
 */
export function validateServicePhoto(raw: unknown, maxBytes = MAX_SERVICE_IMAGE): LinkCheck {
  const value = String(raw ?? "").trim();
  if (!value) return { ok: true, url: "" };
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:") {
        return { ok: false, error: "Photo links must start with https://." };
      }
      return { ok: true, url: url.toString() };
    } catch {
      return { ok: false, error: "That doesn't look like a valid photo link." };
    }
  }
  if (value.startsWith("data:")) {
    if (!DATA_SERVICE_IMAGE.test(value)) {
      return { ok: false, error: "Only PNG, JPEG, WebP or GIF images are allowed." };
    }
    const comma = value.indexOf(",");
    const bytes = Math.floor((value.length - comma - 1) * 0.75);
    if (bytes > maxBytes) {
      return { ok: false, error: `Photos must be smaller than ${formatBytes(maxBytes)}.` };
    }
    return { ok: true, url: value };
  }
  return { ok: false, error: "Photos must be an https:// link or an uploaded image." };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Only allow redirects that stay inside the app. */
export function safeRedirect(value: unknown, fallback = "/messages"): string {
  const path = String(value ?? "").trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  return path;
}
