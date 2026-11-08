"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { updateAvatar } from "@/lib/actions";
import { colorFor } from "@/lib/format";
import { MAX_AVATAR_BYTES } from "@/lib/validation";
import { Avatar, btnOutline, cn } from "./ui";

const MAX_DIMENSION = 320;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

function estimateDataUrl(dataUrl: string) {
  return Math.floor((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    image.src = url;
  });
}

/**
 * Shrinks a chosen photo to a square JPEG data URL small enough for the
 * validator (well under MAX_AVATAR_BYTES) before it is saved.
 */
async function compressPhoto(file: File): Promise<string> {
  const image = await loadImage(file);
  const side = Math.min(image.width, image.height);
  if (!side) throw new Error("That image looks empty.");

  let size = Math.min(MAX_DIMENSION, side);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process that image.");
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);

    let quality = 0.88;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (estimateDataUrl(dataUrl) > MAX_AVATAR_BYTES && quality > 0.45) {
      quality -= 0.08;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    if (estimateDataUrl(dataUrl) <= MAX_AVATAR_BYTES) return dataUrl;
    size = Math.max(64, Math.floor(size * 0.75));
  }

  throw new Error("That photo is too large. Try a smaller image.");
}

type Props = {
  name: string;
  color?: string;
  avatar?: string;
};

export function AvatarUpload({ name, color = colorFor(name), avatar }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(avatar);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();

  function save(dataUrl: string, done: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("avatar", dataUrl);
      const result = await updateAvatar(fd);
      if (result && !result.ok) {
        setError(result.error ?? "Could not save that photo.");
        setPreview(avatar);
        return;
      }
      setError("");
      setStatus(done);
      router.refresh();
    });
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError("");
    setStatus("");
    if (!ACCEPTED.includes(file.type)) {
      setError("Choose a PNG, JPEG, WebP or GIF image.");
      return;
    }

    try {
      const dataUrl = await compressPhoto(file);
      setPreview(dataUrl);
      save(dataUrl, "Profile photo updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that photo.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function remove() {
    setError("");
    setStatus("");
    setPreview(undefined);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("avatar", "");
      fd.set("clear", "1");
      const result = await updateAvatar(fd);
      if (result && !result.ok) {
        setError(result.error ?? "Could not remove that photo.");
        setPreview(avatar);
        return;
      }
      setStatus("Profile photo removed.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <div className="relative">
        <Avatar name={name} src={preview} color={color} size={56} />
        {pending && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-slate-900/40 text-white">
            <Loader2 className="h-5 w-5 animate-spin" />
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-navy">Profile photo</p>
        <p className="text-[11px] text-slate-400">
          Square images work best. We resize photos to keep your profile light.
        </p>
        {error ? (
          <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
            {error}
          </p>
        ) : status ? (
          <p className="mt-1 text-xs font-medium text-emerald-600">{status}</p>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        className="sr-only"
        onChange={(event) => onPick(event.target.files?.[0])}
        aria-label="Choose a profile photo"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
        className={cn(btnOutline, "px-3 py-1.5 text-xs")}
      >
        <Camera className="h-3.5 w-3.5" /> Upload photo
      </button>
      {avatar || preview ? (
        <button
          type="button"
          onClick={remove}
          disabled={pending}
          className={cn(btnOutline, "px-3 py-1.5 text-xs text-rose-600")}
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </button>
      ) : null}
    </div>
  );
}
