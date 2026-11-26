import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CalendarDays,
  Download,
  FileText,
  Folder,
  Lock,
  MapPin,
  MoreHorizontal,
  Pencil,
  Sparkles,
  Trash2,
  Users,
  AudioLines,
} from "lucide-react";
import { AudioPlayer } from "@/components/audio-player";
import { MembersOnly } from "@/components/members-only";
import { KIND_LABEL, VISIBILITY_LABEL } from "@/components/memory-bits";
import { Alert, Avatar, cn, Empty, Toggle } from "@/components/ui";
import { errorText, formatMnDate, fullName } from "@/lib/clan/format";
import { useGovernance, useMemory, usePortal, useRefreshArchive } from "@/lib/clan/hooks";
import { deleteMemory, setAiConsent, toggleSaved } from "@/lib/clan/memories";
import { formatBytes } from "@/lib/clan/upload";
import type { MemoryDetail, MemoryMedia, PublicPerson } from "@/lib/clan/types";

export const Route = createFileRoute("/memories/$memoryId")({
  component: () => (
    <MembersOnly title="Дурсамж">
      <MemoryPage />
    </MembersOnly>
  ),
});

function longDate(memory: MemoryDetail) {
  if (memory.happenedOn) {
    const [y, m, d] = memory.happenedOn.split("-").map(Number);
    return `${y} оны ${m} сарын ${d}`;
  }
  if (memory.happenedYear) return `${memory.happenedYear} он`;
  return formatMnDate(memory.createdAt);
}

function extOf(item: MemoryMedia) {
  const fromName = item.name?.split(".").pop();
  if (fromName && fromName.length <= 5 && fromName !== item.name) return fromName.toUpperCase();
  return (item.contentType.split("/")[1] ?? "").replace("mpeg", "MP3").replace("x-m4a", "M4A").toUpperCase();
}

function MemoryPage() {
  const { memoryId } = Route.useParams();
  const query = useMemory(Number(memoryId));
  const portal = usePortal();
  if (query.isPending) return <div className="skeleton mx-auto h-[32rem] max-w-3xl rounded-2xl" />;
  if (!query.data) {
    return (
      <div className="mx-auto max-w-xl">
        <Empty title="Дурсамж олдсонгүй">
          Устгагдсан эсвэл танд харах эрх олгоогүй байна.{" "}
          <Link to="/memories" className="link">
            Сан руу буцах
          </Link>
        </Empty>
      </div>
    );
  }
  return <MemoryView memory={query.data} people={portal.data?.people ?? []} />;
}

function MemoryView({ memory, people }: { memory: MemoryDetail; people: PublicPerson[] }) {
  const navigate = useNavigate();
  const refresh = useRefreshArchive();
  const governance = useGovernance();
  const byId = new Map(people.map((p) => [p.id, p]));
  const tagged = memory.peopleIds.map((id) => byId.get(id)).filter((p): p is PublicPerson => Boolean(p));
  const images = memory.media.filter((m) => m.contentType.startsWith("image/"));
  const videos = memory.media.filter((m) => m.contentType.startsWith("video/"));
  const audios = memory.media.filter((m) => m.contentType.startsWith("audio/"));
  const files = memory.media.filter((m) => m.contentType === "application/pdf");
  const [active, setActive] = useState(0);
  const [saved, setSaved] = useState(memory.saved);
  const [error, setError] = useState<string | null>(null);
  const narrator = tagged[0];
  const original = audios[0] ?? videos[0] ?? files[0] ?? images[0];

  async function onSave() {
    setSaved((v) => !v);
    try {
      const result = await toggleSaved({ data: memory.id });
      setSaved(result.saved);
      await refresh();
    } catch (err) {
      setSaved(memory.saved);
      setError(errorText(err));
    }
  }

  async function onDelete() {
    if (!confirm(`"${memory.title}" дурсамжийг устгах уу? Эх файлууд мөн устна.`)) return;
    try {
      await deleteMemory({ data: memory.id });
      await refresh();
      await navigate({ to: "/memories" });
    } catch (err) {
      setError(errorText(err));
    }
  }

  const audienceLine =
    memory.visibility === "family"
      ? `Гэр бүлийн ${governance.data?.memberCount ?? ""} гишүүн`.replace("  ", " ")
      : memory.visibility === "private"
        ? "Зөвхөн эзэмшигчид"
        : `${memory.viewerIds.length} сонгосон гишүүн`;

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <article className="grid min-w-0 content-start gap-5">
        <header className="-mx-4 -mt-5 flex items-center justify-between border-b border-line bg-card px-2 py-2 lg:mx-0 lg:mt-0 lg:border-0 lg:bg-transparent lg:p-0">
          <Link to="/memories" className="flex items-center gap-1.5 rounded-md px-2 py-2 text-sm text-ink/80 hover:bg-paper-2">
            <ArrowLeft size={17} aria-hidden /> Дурсамжийн сан
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSave}
              aria-pressed={saved}
              aria-label={saved ? "Хадгалснаас хасах" : "Хадгалах"}
              className="grid h-9 w-9 place-items-center rounded-md hover:bg-paper-2"
            >
              <Bookmark size={18} fill={saved ? "currentColor" : "none"} className="text-accent" aria-hidden />
            </button>
            {memory.canEdit ? <MoreMenu memoryId={memory.id} onDelete={onDelete} /> : null}
          </div>
        </header>

        {images.length || videos.length ? (
          <figure className="grid gap-2">
            <div className="relative overflow-hidden rounded-2xl bg-paper-2">
              {videos.length && !images.length ? (
                <video src={videos[0].url} controls playsInline preload="metadata" className="max-h-[70vh] w-full bg-ink" />
              ) : (
                <img src={images[Math.min(active, images.length - 1)].url} alt="" className="max-h-[70vh] w-full object-cover" />
              )}
              {audios.length ? (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-card/95 px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase">
                  <AudioLines size={13} aria-hidden /> Эх бичлэг · Засварлаагүй
                </span>
              ) : null}
            </div>
            {images.length > 1 ? (
              <div className="nav-scroll flex gap-2 overflow-x-auto">
                {images.map((item, index) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => setActive(index)}
                    aria-label={`${index + 1}-р зураг`}
                    aria-pressed={index === active}
                    className={cn("h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2", index === active ? "border-accent" : "border-transparent")}
                  >
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
            {videos.length && images.length
              ? videos.map((item) => <video key={item.url} src={item.url} controls playsInline preload="metadata" className="w-full rounded-xl bg-ink" />)
              : null}
          </figure>
        ) : null}

        <div className="grid gap-3">
          <p className="kicker">
            {KIND_LABEL[memory.kind]} · {longDate(memory)}
          </p>
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">{memory.title}</h1>
          <div className="flex items-center gap-3">
            {narrator ? <Avatar name={narrator.givenName} seed={narrator.id} size={38} /> : <Avatar name={memory.authorName ?? "?"} size={38} />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{narrator ? fullName(narrator) : (memory.authorName ?? "Гишүүн")}</p>
              <p className="truncate text-xs text-muted">
                {narrator && memory.authorName ? `${memory.authorName} бичиж авсан` : "Нэмсэн"}
                {memory.place ? ` · ${memory.place}` : ""}
              </p>
            </div>
            {memory.visibility !== "family" ? <Lock size={16} className="text-muted" aria-label={VISIBILITY_LABEL[memory.visibility]} /> : null}
          </div>
        </div>

        {audios.map((item, index) => (
          <AudioPlayer
            key={item.url}
            src={item.url}
            durationSec={item.durationSec}
            label={narrator ? `${narrator.givenName}${audios.length > 1 ? ` · ${index + 1}` : ""} — өөрийн дуу хоолой` : (item.name ?? "Эх бичлэг")}
          />
        ))}

        {memory.body ? (
          <div className="grid gap-3 font-display text-[17px] leading-relaxed text-ink/90">
            {memory.body.split(/\n{2,}/).map((para, i) => (
              <p key={i} className="whitespace-pre-line">
                {para}
              </p>
            ))}
          </div>
        ) : null}

        {memory.transcript ? <Transcript text={memory.transcript} who={narrator?.givenName} /> : null}

        {files.length ? (
          <section className="grid gap-2">
            {files.map((item) => (
              <div key={item.url} className="grid gap-2">
                <a href={item.url} target="_blank" rel="noreferrer" className="card flex items-center gap-3 p-3 hover:border-accent">
                  <FileText size={20} className="text-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.name ?? "Баримт"}</span>
                    <span className="block text-xs text-muted">PDF · {formatBytes(item.sizeBytes)}</span>
                  </span>
                  <span className="link">Нээх</span>
                </a>
                <iframe src={item.url} title={item.name ?? "PDF"} className="hidden h-[32rem] w-full rounded-xl border border-line bg-card lg:block" />
              </div>
            ))}
          </section>
        ) : null}

        <AiCard memory={memory} ownerName={memory.authorName ?? "Эзэмшигч"} />

        {error ? <Alert>{error}</Alert> : null}

        <p className="flex flex-wrap items-center justify-center gap-1.5 border-t border-dashed border-line pt-4 text-center text-xs text-muted">
          <Users size={13} aria-hidden /> {audienceLine}
          {original ? ` · Эх файл · ${extOf(original)}` : ""}
        </p>
      </article>

      <aside className="grid content-start gap-4">
        <div className="card grid gap-3 p-4 text-sm">
          <h2 className="font-display text-lg">Дэлгэрэнгүй</h2>
          <Meta icon={CalendarDays} label="Хэзээ" value={longDate(memory)} />
          {memory.place ? <Meta icon={MapPin} label="Хаана" value={memory.place} /> : null}
          {memory.album ? (
            <Meta
              icon={Folder}
              label="Цомог"
              value={
                <Link to="/memories" search={{ album: memory.album }} className="text-accent hover:underline">
                  {memory.album}
                </Link>
              }
            />
          ) : null}
          <Meta icon={Users} label="Харах хүрээ" value={VISIBILITY_LABEL[memory.visibility]} />
        </div>
        {tagged.length ? (
          <div className="card grid gap-2 p-4">
            <h2 className="font-display text-lg">Хэнтэй хамт</h2>
            {tagged.map((person) => (
              <Link
                key={person.id}
                to="/people/$personId"
                params={{ personId: String(person.id) }}
                className="flex items-center gap-2.5 rounded-md p-1 text-sm hover:bg-paper"
              >
                <Avatar name={person.givenName} seed={person.id} size={28} />
                <span className="flex-1 truncate">{fullName(person)}</span>
                <ArrowRight size={14} className="text-muted" aria-hidden />
              </Link>
            ))}
          </div>
        ) : null}
        {memory.media.length ? (
          <div className="card grid gap-1 p-4">
            <h2 className="mb-1 font-display text-lg">Эх файлууд</h2>
            {memory.media.map((item) => (
              <a key={item.url} href={item.url} download={item.name ?? undefined} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-md p-1.5 text-xs hover:bg-paper">
                <Download size={14} className="text-muted" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{item.name ?? extOf(item)}</span>
                <span className="text-muted tabular-nums">{item.sizeBytes ? formatBytes(item.sizeBytes) : extOf(item)}</span>
              </a>
            ))}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

function Meta({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon size={15} className="mt-0.5 text-muted" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p>{value}</p>
      </div>
    </div>
  );
}

function MoreMenu({ memoryId, onDelete }: { memoryId: number; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Бусад үйлдэл"
        aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-md hover:bg-paper-2"
      >
        <MoreHorizontal size={18} aria-hidden />
      </button>
      {open ? (
        <div className="card absolute top-full right-0 z-30 mt-1 grid w-44 gap-0.5 p-1.5">
          <Link
            to="/memories/$memoryId/edit"
            params={{ memoryId: String(memoryId) }}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-paper"
          >
            <Pencil size={14} aria-hidden /> Засах
          </Link>
          <button type="button" onClick={onDelete} className="flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-danger hover:bg-paper">
            <Trash2 size={14} aria-hidden /> Устгах
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Transcript({ text, who }: { text: string; who?: string }) {
  const [full, setFull] = useState(false);
  const parts = text.split(/\n{2,}/).filter(Boolean);
  const shown = full ? parts : parts.slice(0, 1);
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl">{who ? `${who}-ийн ярианаас` : "Ярианаас"}</h2>
        {parts.length > 1 || text.length > 280 ? (
          <button type="button" className="link" onClick={() => setFull((v) => !v)}>
            {full ? "Хураах" : "Бүтнээр нь"}
          </button>
        ) : null}
      </div>
      {shown.map((para, i) => (
        <blockquote key={i} className={cn("border-l-2 border-gold pl-4 font-display text-[17px] leading-relaxed italic", !full && "line-clamp-5")}>
          “{para.trim()}”
        </blockquote>
      ))}
      <p className="text-xs text-muted">Гэр бүлийн гишүүн бичвэрлэсэн · Эх бичлэгтэй хамт хадгалагдана.</p>
    </section>
  );
}

function AiCard({ memory, ownerName }: { memory: MemoryDetail; ownerName: string }) {
  const refresh = useRefreshArchive();
  const [status, setStatus] = useState(memory.aiStatus);
  const [requestedByMe, setRequestedByMe] = useState(memory.aiRequestedByMe);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const owner = memory.mine;
  const source = memory.kind === "audio" || memory.kind === "video" ? "ярианаас" : "энэ дурсамжаас";
  const original = memory.kind === "audio" || memory.kind === "video" ? "эх бичлэгийг" : "эх агуулгыг";

  async function act(action: "allow" | "off" | "request") {
    setBusy(true);
    setError(null);
    try {
      const result = await setAiConsent({ data: { id: memory.id, action } });
      setStatus(result.status);
      if (action === "request") setRequestedByMe(true);
      await refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const allowed = status === "allowed";
  let line: string;
  if (allowed) line = `Зөвшөөрсөн. AI туслах холбогдоход ${source} гол санааг гаргана. AI нь ${original} өөрчлөхгүй.`;
  else if (owner && status === "requested")
    line = `${memory.aiRequestedByName ?? "Гэр бүлийн гишүүн"} AI туслах ашиглах зөвшөөрөл хүссэн байна.`;
  else line = `Одоогоор идэвхгүй. ${owner ? "Та" : ownerName} зөвшөөрвөл ${source} гол санааг гаргана. AI нь ${original} өөрчлөхгүй.`;

  return (
    <section className="grid gap-2 rounded-xl border border-dashed border-gold/50 bg-sand/60 p-4">
      <div className="flex items-center gap-3">
        <Sparkles size={17} className="text-gold" aria-hidden />
        <h2 className="flex-1 text-sm font-semibold">AI туслах · Сонголтоор</h2>
        <Toggle
          checked={allowed}
          disabled={!owner || busy}
          onChange={(next) => void act(next ? "allow" : "off")}
          label="AI туслахыг зөвшөөрөх"
        />
      </div>
      <p className="text-sm text-muted">{line}</p>
      {!owner && !allowed ? (
        requestedByMe || status === "requested" ? (
          <p className="text-xs font-semibold text-accent">Зөвшөөрлийн хүсэлт илгээгдсэн</p>
        ) : (
          <button type="button" className="link w-fit" disabled={busy} onClick={() => void act("request")}>
            Эзэмшигчээс зөвшөөрөл хүсэх <ArrowRight size={14} aria-hidden />
          </button>
        )
      ) : null}
      {owner && status === "requested" ? (
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary min-h-9" disabled={busy} onClick={() => void act("allow")}>
            Зөвшөөрөх
          </button>
          <button type="button" className="btn btn-ghost min-h-9" disabled={busy} onClick={() => void act("off")}>
            Татгалзах
          </button>
        </div>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
    </section>
  );
}
