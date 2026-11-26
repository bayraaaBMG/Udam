import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  ImagePlus,
  MapPin,
  Mic,
  PenLine,
  Sparkles,
  Square,
  Upload,
  Users,
  Video,
  X,
  Images,
} from "lucide-react";
import { formatBytes, formatDuration, uploadMemoryFile } from "@/lib/clan/upload";
import { saveMemory } from "@/lib/clan/memories";
import { useRefreshArchive } from "@/lib/clan/hooks";
import { errorText } from "@/lib/clan/format";
import type { MemoryDetail, MemoryKind, MemoryMedia, PublicPerson, Visibility } from "@/lib/clan/types";
import { PeoplePicker } from "./people-picker";
import { VISIBILITY_LABEL } from "./memory-bits";
import { Alert, cn, Toggle } from "./ui";

const DRAFT_KEY = "udam:memory-draft";

const TABS: { kind: MemoryKind; label: string; icon: typeof Images; accept: string; add: string }[] = [
  { kind: "photo", label: "Зураг", icon: Images, accept: "image/*", add: "Зураг нэмэх" },
  { kind: "video", label: "Видео", icon: Video, accept: "video/*,image/*", add: "Видео нэмэх" },
  { kind: "audio", label: "Дуу", icon: Mic, accept: "audio/*,image/*", add: "Дуу нэмэх" },
  { kind: "text", label: "Текст", icon: PenLine, accept: "image/*", add: "Зураг хавсаргах" },
  { kind: "document", label: "Баримт", icon: FileText, accept: "application/pdf,image/*", add: "Баримт нэмэх" },
];

type Upload = { key: string; name: string; progress: number; error?: string };

type Draft = {
  kind: MemoryKind;
  title: string;
  body: string;
  transcript: string;
  happenedOn: string;
  place: string;
  album: string;
  visibility: Visibility;
  viewerIds: number[];
  peopleIds: number[];
  aiAllowed: boolean;
  media: MemoryMedia[];
  savedAt?: string;
};

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function writeDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* private mode — drafts are a convenience only */
  }
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function MemoryForm({
  people,
  uploadsEnabled,
  familyCount,
  defaultVisibility,
  initial,
  album: initialAlbum,
  prompt,
}: {
  people: PublicPerson[];
  uploadsEnabled: boolean;
  familyCount: number;
  defaultVisibility: Visibility;
  initial?: MemoryDetail;
  album?: string;
  prompt?: { id: number; question: string } | null;
}) {
  const navigate = useNavigate();
  const refresh = useRefreshArchive();
  const editing = Boolean(initial);
  const [kind, setKind] = useState<MemoryKind>(initial?.kind ?? "photo");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [transcript, setTranscript] = useState(initial?.transcript ?? "");
  const [happenedOn, setHappenedOn] = useState(initial?.happenedOn ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [album, setAlbum] = useState(initial?.album ?? initialAlbum ?? "");
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? defaultVisibility);
  const [viewerIds, setViewerIds] = useState<number[]>(initial?.viewerIds ?? []);
  const [peopleIds, setPeopleIds] = useState<number[]>(initial?.peopleIds ?? []);
  const [aiAllowed, setAiAllowed] = useState(initial?.aiStatus === "allowed");
  const [media, setMedia] = useState<MemoryMedia[]>(initial?.media ?? []);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const restored = useRef(false);

  const tab = TABS.find((item) => item.kind === kind) ?? TABS[0];
  const uploading = uploads.some((item) => !item.error);

  // New memories: restore an unsent draft once, then autosave as the user types.
  useEffect(() => {
    if (editing || restored.current) return;
    restored.current = true;
    const draft = readDraft();
    if (!draft) return;
    setKind(draft.kind);
    setTitle(draft.title);
    setBody(draft.body);
    setTranscript(draft.transcript);
    setHappenedOn(draft.happenedOn);
    setPlace(draft.place);
    if (!initialAlbum) setAlbum(draft.album);
    setVisibility(draft.visibility);
    setViewerIds(draft.viewerIds);
    setPeopleIds(draft.peopleIds);
    setAiAllowed(draft.aiAllowed);
    setMedia(draft.media);
    setSavedAt(draft.savedAt ?? null);
  }, [editing, initialAlbum]);

  const draft: Draft = useMemo(
    () => ({ kind, title, body, transcript, happenedOn, place, album, visibility, viewerIds, peopleIds, aiAllowed, media }),
    [kind, title, body, transcript, happenedOn, place, album, visibility, viewerIds, peopleIds, aiAllowed, media],
  );
  const hasContent = Boolean(title || body || transcript || media.length);

  useEffect(() => {
    if (editing || !restored.current || !hasContent) return;
    const timer = setTimeout(() => {
      const at = nowTime();
      writeDraft({ ...draft, savedAt: at });
      setSavedAt(at);
    }, 1200);
    return () => clearTimeout(timer);
  }, [draft, editing, hasContent]);

  function saveDraftNow() {
    const at = nowTime();
    writeDraft({ ...draft, savedAt: at });
    setSavedAt(at);
  }

  async function addFiles(files: FileList | File[]) {
    setError(null);
    for (const file of Array.from(files)) {
      const key = `${file.name}-${file.size}-${Date.now()}`;
      setUploads((list) => [...list, { key, name: file.name, progress: 0 }]);
      try {
        const item = await uploadMemoryFile(file, uploadsEnabled, (progress) =>
          setUploads((list) => list.map((u) => (u.key === key ? { ...u, progress } : u))),
        );
        setMedia((list) => [...list, item]);
        setUploads((list) => list.filter((u) => u.key !== key));
      } catch (err) {
        setUploads((list) => list.map((u) => (u.key === key ? { ...u, error: errorText(err) } : u)));
      }
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (uploading) return;
    setBusy(true);
    setError(null);
    try {
      const result = await saveMemory({
        data: {
          id: initial?.id ?? null,
          kind,
          title,
          body,
          transcript,
          happenedOn,
          place,
          album,
          visibility,
          aiAllowed,
          peopleIds,
          viewerIds: visibility === "selected" ? viewerIds : [],
          promptId: initial?.promptId ?? prompt?.id ?? null,
          media,
        },
      });
      if (!editing) writeDraft(null);
      await refresh();
      await navigate({ to: "/memories/$memoryId", params: { memoryId: String(result.id) } });
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const totalBytes = media.reduce((sum, item) => sum + item.sizeBytes, 0);
  const audienceText =
    visibility === "family"
      ? `Гэр бүлийн ${familyCount} гишүүн`
      : visibility === "private"
        ? "Зөвхөн танд"
        : `${viewerIds.length} сонгосон гишүүн`;
  const cancelTo = initial ? `/memories/${initial.id}` : "/memories";

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-2xl gap-5">
      <header className="-mx-4 -mt-5 flex items-center justify-between border-b border-line bg-card px-4 py-3 lg:hidden">
        <a href={cancelTo} className="text-sm text-muted">
          Болих
        </a>
        <p className="text-sm font-semibold">{editing ? "Дурсамж засах" : "Дурсамж нэмэх"}</p>
        {editing ? <span className="w-10" /> : (
          <button type="button" className="text-sm font-medium text-accent" onClick={saveDraftNow}>
            Ноорог
          </button>
        )}
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">{editing ? "Дурсамжаа засах" : "Өнөөдрийн нэгэн мөч"}</h1>
          <p className="text-sm text-muted">Жижигхэн мөч ч гэр бүлийн том түүхийн хэсэг.</p>
        </div>
        <div className="hidden gap-2 lg:flex">
          <Link to={cancelTo} className="btn btn-ghost">
            Болих
          </Link>
          {editing ? null : (
            <button type="button" className="btn btn-secondary" onClick={saveDraftNow}>
              Ноорог хадгалах
            </button>
          )}
        </div>
      </div>

      {prompt && !editing ? (
        <p className="rounded-lg bg-accent-soft px-4 py-3 text-sm">
          <span className="font-semibold text-accent">Долоо хоногийн асуулт: </span>
          {prompt.question}
        </p>
      ) : null}

      <div className="grid grid-cols-5 gap-2" role="tablist" aria-label="Дурсамжийн төрөл">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = item.kind === kind;
          return (
            <button
              key={item.kind}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setKind(item.kind)}
              className={cn(
                "grid justify-items-center gap-1 rounded-lg border py-2.5 text-xs transition-colors",
                active ? "border-accent bg-accent-soft font-semibold text-accent" : "border-line bg-card text-muted hover:text-ink",
              )}
            >
              <Icon size={19} strokeWidth={1.75} aria-hidden />
              {item.label}
            </button>
          );
        })}
      </div>

      <input
        ref={fileInput}
        type="file"
        multiple
        accept={tab.accept}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          if (event.target.files?.length) void addFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <section
        className={cn("grid gap-2", dragging ? "rounded-xl ring-2 ring-accent" : "")}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (event.dataTransfer.files.length) void addFiles(event.dataTransfer.files);
        }}
      >
        {media.length ? (
          <MediaPreview media={media} onRemove={(url) => setMedia((list) => list.filter((m) => m.url !== url))} onAdd={() => fileInput.current?.click()} addLabel={tab.add} />
        ) : kind === "text" ? null : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="grid min-h-44 place-items-center content-center gap-2 rounded-xl border-2 border-dashed border-line bg-card px-6 py-8 text-center hover:border-accent"
          >
            <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent">
              <Upload size={19} aria-hidden />
            </span>
            <span className="text-sm font-semibold">{tab.add}</span>
            <span className="text-xs text-muted">Файл сонгох эсвэл энд чирч оруулна. Эх файл өөрчлөгдөхгүй хадгалагдана.</span>
          </button>
        )}
        {kind === "audio" ? <Recorder onRecorded={(file) => void addFiles([file])} /> : null}
        {kind === "text" && !media.length ? (
          <button type="button" className="link w-fit" onClick={() => fileInput.current?.click()}>
            <ImagePlus size={15} aria-hidden /> Зураг хавсаргах (заавал биш)
          </button>
        ) : null}
        {uploads.map((item) => (
          <div key={item.key} className="grid gap-1 rounded-lg border border-line bg-card px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">{item.name}</span>
              {item.error ? (
                <button type="button" aria-label="Хаах" onClick={() => setUploads((list) => list.filter((u) => u.key !== item.key))}>
                  <X size={13} aria-hidden />
                </button>
              ) : (
                <span className="tabular-nums text-muted">{item.progress}%</span>
              )}
            </div>
            {item.error ? (
              <span className="text-danger">{item.error}</span>
            ) : (
              <span className="h-1 overflow-hidden rounded-full bg-paper-2">
                <span className="block h-full bg-accent transition-[width]" style={{ width: `${item.progress}%` }} />
              </span>
            )}
          </div>
        ))}
        {media.length ? (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Check size={13} className="text-accent" aria-hidden />
            {media.length} файл · {formatBytes(totalBytes)} · Байршуулсан
          </p>
        ) : null}
        {!uploadsEnabled && kind !== "photo" && kind !== "text" ? (
          <p className="text-xs text-muted">Видео, аудио, PDF-д Vercel Blob сан тохируулах шаардлагатай.</p>
        ) : null}
      </section>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium">Дурсамжийн нэр *</span>
        <input
          className="control"
          required
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Жишээ нь: Эмээтэйгээ бууз хийсэн өдөр"
        />
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium">Энэ мөчийн түүх</span>
        <textarea
          className="control min-h-32 py-2.5 leading-relaxed"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Юу болсон бэ? Хэн юу хэлсэн бэ? Ямар үнэр, ямар дуу байсан бэ?"
        />
      </label>

      {kind === "audio" || kind === "video" ? (
        <label className="grid gap-1.5">
          <span className="text-sm font-medium">Яриаг бичвэрээр (заавал биш)</span>
          <textarea
            className="control min-h-28 py-2.5 leading-relaxed"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Бичлэгт яригдсан үгсийг бичвэл хайлтад олдоно."
          />
        </label>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5">
          <span className="text-sm font-medium">Хэзээ</span>
          <span className="relative">
            <CalendarDays size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden />
            <input type="date" className="control pl-9" value={happenedOn} onChange={(e) => setHappenedOn(e.target.value)} />
          </span>
        </label>
        <label className="grid gap-1.5">
          <span className="text-sm font-medium">Хаана</span>
          <span className="relative">
            <MapPin size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden />
            <input className="control pl-9" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Эмээгийнд" />
          </span>
        </label>
      </div>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium">Цомог</span>
        <input className="control" value={album} onChange={(e) => setAlbum(e.target.value)} placeholder="Жор, уламжлал" />
      </label>

      <div className="grid gap-2">
        <span className="text-sm font-medium">Хэнтэй хамт?</span>
        <PeoplePicker people={people} selected={peopleIds} onChange={setPeopleIds} addLabel="Хүн нэмэх" />
      </div>

      <section className="card divide-y divide-line">
        <div className="grid gap-3 p-4">
          <button
            type="button"
            className="flex w-full items-center gap-3 text-left"
            aria-expanded={audienceOpen}
            onClick={() => setAudienceOpen((v) => !v)}
          >
            <Users size={18} className="text-muted" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Хэн үзэх вэ?</span>
              <span className="block text-xs text-muted">{audienceText}</span>
            </span>
            <ChevronDown size={16} className={cn("text-muted transition-transform", audienceOpen ? "rotate-180" : "")} aria-hidden />
          </button>
          {audienceOpen ? (
            <div className="grid gap-2 pl-8">
              {(["family", "private", "selected"] as Visibility[]).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="visibility"
                    className="h-4 w-4 accent-[var(--color-accent)]"
                    checked={visibility === option}
                    onChange={() => setVisibility(option)}
                  />
                  {VISIBILITY_LABEL[option]}
                </label>
              ))}
              {visibility === "selected" ? (
                <div className="grid gap-1.5 pt-1">
                  <PeoplePicker people={people} selected={viewerIds} onChange={setViewerIds} addLabel="Харах хүн нэмэх" />
                  <p className="text-xs text-muted">Сонгосон хүн бүртгэлтэй гишүүнтэй холбогдсон үед л харна.</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-3 p-4">
          <Sparkles size={18} className="text-muted" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">AI туслахад ашиглах</span>
            <span className="block text-xs text-muted">
              {aiAllowed
                ? "Зөвшөөрсөн. AI туслах холбогдоход эндээс хураангуй гаргана."
                : "Идэвхгүй. Энэ дурсамжаас хураангуй гаргах зөвшөөрлийг тусад нь өгнө."}
            </span>
          </span>
          <Toggle checked={aiAllowed} onChange={setAiAllowed} label="AI туслахад ашиглах" />
        </div>
      </section>

      {error ? <Alert>{error}</Alert> : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/96 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <div className="mx-auto grid max-w-2xl gap-1.5">
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy || uploading}>
            <Check size={17} aria-hidden />
            {busy ? "Хадгалж байна…" : uploading ? "Файл илгээж байна…" : editing ? "Өөрчлөлт хадгалах" : "Дурсамж хадгалах"}
          </button>
          <p className="text-center text-[11px] text-muted">
            {editing ? "Эх файл өөрчлөгдөхгүй." : savedAt ? `Ноорог ${savedAt}-д хадгалагдсан · Зөвхөн танд харагдана` : "Ноорог автоматаар хадгалагдана · Зөвхөн танд харагдана"}
          </p>
        </div>
      </div>
    </form>
  );
}

function MediaPreview({
  media,
  onRemove,
  onAdd,
  addLabel,
}: {
  media: MemoryMedia[];
  onRemove: (url: string) => void;
  onAdd: () => void;
  addLabel: string;
}) {
  const [first, ...rest] = media;
  return (
    <div className="grid gap-2">
      <div className="relative overflow-hidden rounded-xl bg-paper-2">
        <MediaTile item={first} large />
        <button
          type="button"
          onClick={() => onRemove(first.url)}
          className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-card/95 shadow"
          aria-label="Файл хасах"
        >
          <X size={15} aria-hidden />
        </button>
        <button type="button" onClick={onAdd} className="btn absolute bottom-3 left-3 min-h-9 bg-card/95 px-3 text-xs shadow">
          <ImagePlus size={14} aria-hidden /> {addLabel}
        </button>
      </div>
      {rest.length ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {rest.map((item) => (
            <div key={item.url} className="relative aspect-square overflow-hidden rounded-lg bg-paper-2">
              <MediaTile item={item} />
              <button
                type="button"
                onClick={() => onRemove(item.url)}
                className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-card/95"
                aria-label="Файл хасах"
              >
                <X size={12} aria-hidden />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MediaTile({ item, large }: { item: MemoryMedia; large?: boolean }) {
  const box = large ? "aspect-[4/3] w-full" : "h-full w-full";
  if (item.contentType.startsWith("image/")) return <img src={item.url} alt="" className={cn(box, "object-cover")} />;
  if (item.contentType.startsWith("video/")) {
    return <video src={`${item.url}#t=0.5`} muted playsInline preload="metadata" className={cn(box, "bg-ink object-cover")} />;
  }
  const Icon = item.contentType.startsWith("audio/") ? Mic : FileText;
  return (
    <div className={cn(box, "grid place-items-center content-center gap-1 bg-accent p-3 text-center text-accent-fg", large ? "min-h-40" : "")}>
      <Icon size={large ? 28 : 18} aria-hidden />
      <span className={cn("max-w-full truncate", large ? "text-sm" : "text-[10px]")}>{item.name ?? "Файл"}</span>
      {large && item.durationSec ? <span className="text-xs text-accent-fg/75">{formatDuration(item.durationSec)}</span> : null}
    </div>
  );
}

/** Record a voice memory straight from the phone/laptop microphone. */
function Recorder({ onRecorded }: { onRecorded: (file: File) => void }) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => chunks.push(event.data);
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = rec.mimeType || "audio/webm";
        const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        onRecorded(new File(chunks, `bichleg-${Date.now()}.${ext}`, { type: mime.split(";")[0] }));
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      setError("Микрофон ашиглах зөвшөөрөл олгоогүй байна.");
    }
  }

  function stop() {
    recorder.current?.stop();
    recorder.current = null;
    setRecording(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {recording ? (
        <button type="button" className="btn btn-danger" onClick={stop}>
          <Square size={14} fill="currentColor" aria-hidden /> Зогсоох · {formatDuration(seconds)}
        </button>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={start}>
          <Mic size={15} aria-hidden /> Шууд бичлэг хийх
        </button>
      )}
      {recording ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" aria-label="Бичиж байна" /> : null}
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}
