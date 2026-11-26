import { Link } from "@tanstack/react-router";
import { Bookmark, BookOpen, FileText, Images, Lock, Mic, PenLine, Users, Video } from "lucide-react";
import { formatMnDate } from "@/lib/clan/format";
import { formatDuration } from "@/lib/clan/upload";
import type { MemoryKind, MemorySummary, Visibility } from "@/lib/clan/types";
import { Waveform } from "./audio-player";
import { cn } from "./ui";

export const KIND_LABEL: Record<MemoryKind, string> = {
  photo: "Зураг",
  video: "Видео",
  audio: "Дуу хоолой",
  text: "Тэмдэглэл",
  document: "Баримт бичиг",
};

export const KIND_CHIP: Record<MemoryKind, string> = {
  photo: "Зураг",
  video: "Видео",
  audio: "Дуу хоолой",
  text: "Тэмдэглэл",
  document: "Баримт",
};

export const KIND_ICON: Record<MemoryKind, typeof Images> = {
  photo: Images,
  video: Video,
  audio: Mic,
  text: PenLine,
  document: FileText,
};

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  family: "Гэр бүлд нээлттэй",
  private: "Зөвхөн надад",
  selected: "Сонгосон гишүүдэд",
};

export function memoryDate(memory: Pick<MemorySummary, "happenedOn" | "happenedYear" | "createdAt">) {
  if (memory.happenedOn) return formatMnDate(memory.happenedOn);
  if (memory.happenedYear) return `${memory.happenedYear} он`;
  return formatMnDate(memory.createdAt);
}

export function kindLabel(memory: MemorySummary) {
  if (memory.kind === "photo" && memory.media.length > 1) return "Зургийн цомог";
  if (memory.album && memory.kind === "text") return memory.album;
  return KIND_LABEL[memory.kind];
}

function primaryMedia(memory: MemorySummary) {
  const prefix = memory.kind === "audio" ? "audio/" : memory.kind === "video" ? "video/" : null;
  return prefix ? memory.media.find((item) => item.contentType.startsWith(prefix)) : undefined;
}

export function mediaBadge(memory: MemorySummary) {
  const main = primaryMedia(memory);
  const images = memory.media.filter((item) => item.contentType.startsWith("image/")).length;
  switch (memory.kind) {
    case "audio":
      return { icon: Mic, text: formatDuration(main?.durationSec) };
    case "video":
      return { icon: Video, text: formatDuration(main?.durationSec) };
    case "photo":
      return { icon: Images, text: `${Math.max(1, images)} зураг` };
    case "document": {
      const pdfs = memory.media.filter((item) => item.contentType === "application/pdf").length;
      return { icon: FileText, text: pdfs ? `PDF · ${pdfs} файл` : `${memory.media.length} файл` };
    }
    default:
      return { icon: BookOpen, text: "Тэмдэглэл" };
  }
}

export function MemoryCover({ memory, className }: { memory: MemorySummary; className?: string }) {
  const video = memory.kind === "video" ? primaryMedia(memory) : undefined;
  if (memory.cover) {
    return <img src={memory.cover.url} alt="" loading="lazy" className={cn("h-full w-full object-cover", className)} />;
  }
  if (video) {
    return (
      <video
        src={`${video.url}#t=0.5`}
        muted
        playsInline
        preload="metadata"
        className={cn("h-full w-full bg-ink object-cover", className)}
      />
    );
  }
  if (memory.kind === "audio") {
    return (
      <div className={cn("grid h-full w-full place-items-center bg-accent px-8", className)}>
        <Waveform seed={primaryMedia(memory)?.url ?? String(memory.id)} count={32} className="h-14 w-full" />
      </div>
    );
  }
  // Text and documents: a paper sheet with the opening lines.
  return (
    <div className={cn("grid h-full w-full place-items-center bg-sand p-5", className)}>
      <div className="h-full w-[78%] overflow-hidden rounded-sm bg-card px-4 py-3 shadow-sm">
        <p className="text-[10px] text-faint">{memoryDate(memory)}</p>
        <p className="mt-1 font-display text-sm italic">{memory.title}</p>
        <p className="mt-1.5 line-clamp-4 font-display text-[11px] leading-relaxed text-muted">
          {memory.excerpt ?? (memory.kind === "document" ? "Баримт бичиг" : "")}
        </p>
      </div>
    </div>
  );
}

export function MemoryCard({
  memory,
  onToggleSave,
  layout = "grid",
}: {
  memory: MemorySummary;
  onToggleSave?: (id: number) => void;
  layout?: "grid" | "list";
}) {
  const badge = mediaBadge(memory);
  const BadgeIcon = badge.icon;
  const list = layout === "list";
  return (
    <article className={cn("card group relative overflow-hidden", list ? "flex gap-4 p-3" : "flex flex-col")}>
      <div className={cn("relative overflow-hidden bg-paper-2", list ? "h-24 w-32 shrink-0 rounded-lg" : "aspect-[4/3]")}>
        <MemoryCover memory={memory} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        {list ? null : (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2 py-1 text-[11px] font-medium tabular-nums">
            <BadgeIcon size={12} aria-hidden /> {badge.text}
          </span>
        )}
      </div>
      {onToggleSave ? (
        <button
          type="button"
          onClick={() => onToggleSave(memory.id)}
          className={cn(
            "absolute z-10 grid h-8 w-8 place-items-center rounded-md bg-card/95 shadow-sm",
            list ? "top-3 right-3" : "top-2.5 right-2.5",
          )}
          aria-pressed={memory.saved}
          aria-label={memory.saved ? "Хадгалснаас хасах" : "Хадгалах"}
        >
          <Bookmark size={15} fill={memory.saved ? "currentColor" : "none"} className="text-accent" aria-hidden />
        </button>
      ) : null}
      <div className={cn("grid min-w-0 flex-1 content-start gap-1.5", list ? "py-1 pr-10" : "p-4")}>
        <p className="kicker">{kindLabel(memory)}</p>
        <h3 className="font-display text-lg leading-snug">
          <Link
            to="/memories/$memoryId"
            params={{ memoryId: String(memory.id) }}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {memory.title}
          </Link>
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            {memory.visibility !== "family" ? <VisibilityIcon visibility={memory.visibility} /> : null}
            {memory.authorName ?? "Гишүүн"}
          </span>
          <span className="shrink-0 tabular-nums">{memoryDate(memory)}</span>
        </div>
      </div>
    </article>
  );
}

export function VisibilityIcon({ visibility }: { visibility: Visibility }) {
  if (visibility === "private") return <Lock size={12} aria-label="Зөвхөн танд" />;
  if (visibility === "selected") return <Users size={12} aria-label="Сонгосон гишүүдэд" />;
  return null;
}
