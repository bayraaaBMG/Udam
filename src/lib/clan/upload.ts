import { getBearerToken } from "@/lib/auth/client";
import { fileToJpeg } from "./image";
import type { MemoryMedia } from "./types";

function mediaDuration(file: File): Promise<number | null> {
  if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith("audio/") ? "audio" : "video");
    const url = URL.createObjectURL(file);
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    el.preload = "metadata";
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? Math.round(el.duration) : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}

function safeName(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, "") : "";
  const base = (dot > 0 ? name.slice(0, dot) : name).replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 60) || "file";
  return `${base}${ext}`;
}

/**
 * Upload one file for a memory. With Vercel Blob configured the browser sends
 * it straight to Blob storage; without it (local dev) only images work, kept
 * as a compressed inline image.
 */
export async function uploadMemoryFile(
  file: File,
  uploadsEnabled: boolean,
  onProgress?: (percent: number) => void,
): Promise<MemoryMedia> {
  const durationSec = await mediaDuration(file);
  if (!uploadsEnabled) {
    if (!file.type.startsWith("image/")) {
      throw new Error("Видео, аудио, PDF хадгалахын тулд Vercel Blob сан тохируулна уу.");
    }
    const url = await fileToJpeg(file);
    onProgress?.(100);
    return { url, contentType: "image/jpeg", name: file.name, sizeBytes: Math.round(url.length * 0.75), durationSec: null };
  }
  const { upload } = await import("@vercel/blob/client");
  const token = getBearerToken();
  const blob = await upload(`memories/${safeName(file.name)}`, file, {
    access: "public",
    handleUploadUrl: "/api/upload",
    contentType: file.type || undefined,
    multipart: file.size > 40 * 1024 * 1024,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
  });
  return {
    url: blob.url,
    contentType: file.type || blob.contentType,
    name: file.name,
    sizeBytes: file.size,
    durationSec,
  };
}

export function formatBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} ГБ`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} МБ`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${bytes} Б`;
}

export function formatDuration(sec: number | null | undefined) {
  if (!sec || !Number.isFinite(sec)) return "0:00";
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
