import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Folder, FolderPlus, LayoutGrid, List, Lock, Search, SlidersHorizontal, X } from "lucide-react";
import { MembersOnly } from "@/components/members-only";
import { KIND_CHIP, MemoryCard, VISIBILITY_LABEL } from "@/components/memory-bits";
import { cn, Empty, PageHeader } from "@/components/ui";
import { CLAN_GENITIVE, fullName, norm } from "@/lib/clan/format";
import { useLibrary, usePortal } from "@/lib/clan/hooks";
import { toggleSaved } from "@/lib/clan/memories";
import type { Library as LibraryData, MemoryKind, MemorySummary, PublicPerson, Visibility } from "@/lib/clan/types";
import { useQueryClient } from "@tanstack/react-query";

type Search = { album?: string; focus?: string; person?: string; kind?: string; q?: string };

export const Route = createFileRoute("/memories/")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    album: typeof search.album === "string" && search.album ? search.album : undefined,
    focus: typeof search.focus === "string" && search.focus ? search.focus : undefined,
    person: typeof search.person === "string" && search.person ? search.person : undefined,
    kind: typeof search.kind === "string" && search.kind ? search.kind : undefined,
    q: typeof search.q === "string" && search.q ? search.q : undefined,
  }),
  component: () => (
    <MembersOnly title="Дурсамжийн сан">
      <Library />
    </MembersOnly>
  ),
});

const KINDS: MemoryKind[] = ["photo", "video", "audio", "text", "document"];
const PAGE_SIZE = 9;
type Sort = "recent" | "oldest" | "newest";

function yearOf(memory: MemorySummary) {
  return memory.happenedYear ?? Number(memory.createdAt.slice(0, 4));
}

function Library() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/memories/" });
  const library = useLibrary();
  const portal = usePortal();
  const client = useQueryClient();
  const people = portal.data?.people ?? [];
  const memories = library.data?.memories ?? [];
  const searchRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(search.q ?? "");
  const [kind, setKind] = useState<MemoryKind | "all" | "saved">(
    KINDS.includes(search.kind as MemoryKind) ? (search.kind as MemoryKind) : "all",
  );
  const [personId, setPersonId] = useState(search.person ?? "");
  const [place, setPlace] = useState("");
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [scopes, setScopes] = useState<Visibility[]>(["family", "private", "selected"]);
  const [sort, setSort] = useState<Sort>("recent");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [albumDialog, setAlbumDialog] = useState(false);
  const album = search.album ?? "";

  useEffect(() => {
    if (search.focus) searchRef.current?.focus();
  }, [search.focus]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const years = useMemo(() => [...new Set(memories.map(yearOf))].sort((a, b) => a - b), [memories]);
  const places = useMemo(() => [...new Set(memories.map((m) => m.place).filter((p): p is string => Boolean(p)))].sort(), [memories]);
  const albums = useMemo(() => {
    const counts = new Map<string, number>();
    for (const memory of memories) if (memory.album) counts.set(memory.album, (counts.get(memory.album) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [memories]);
  const taggedPeople = useMemo(() => {
    const ids = new Set(memories.flatMap((m) => m.peopleIds));
    return people.filter((p) => ids.has(p.id));
  }, [memories, people]);

  // Everything except the kind chip, so chip counts reflect the other filters.
  const base = useMemo(() => {
    const needle = norm(query.trim());
    return memories.filter((memory) => {
      if (album && memory.album !== album) return false;
      if (personId && !memory.peopleIds.includes(Number(personId))) return false;
      if (place && memory.place !== place) return false;
      const year = yearOf(memory);
      if (fromYear && year < Number(fromYear)) return false;
      if (toYear && year > Number(toYear)) return false;
      if (!scopes.includes(memory.visibility)) return false;
      if (!needle) return true;
      const names = memory.peopleIds.map((id) => (byId.get(id) ? fullName(byId.get(id) as PublicPerson) : "")).join(" ");
      const hay = norm([memory.title, memory.excerpt, memory.place, memory.album, memory.authorName, names, String(year)].join(" "));
      return hay.includes(needle);
    });
  }, [memories, album, personId, place, fromYear, toYear, scopes, query, byId]);

  const filtered = useMemo(() => {
    const rows = base.filter((m) => (kind === "all" ? true : kind === "saved" ? m.saved : m.kind === kind));
    const dateKey = (m: MemorySummary) => m.happenedOn ?? (m.happenedYear ? `${m.happenedYear}` : m.createdAt);
    if (sort === "oldest") return [...rows].sort((a, b) => dateKey(a).localeCompare(dateKey(b)));
    if (sort === "newest") return [...rows].sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
    return rows;
  }, [base, kind, sort]);

  useEffect(() => setPage(1), [query, kind, personId, place, fromYear, toYear, scopes, sort, album]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const activeFilters = Boolean(personId || place || fromYear || toYear || scopes.length !== 3 || album);

  async function onToggleSave(id: number) {
    client.setQueriesData<LibraryData>({ queryKey: ["library"] }, (old) =>
      old ? { ...old, memories: old.memories.map((m) => (m.id === id ? { ...m, saved: !m.saved } : m)) } : old,
    );
    await toggleSaved({ data: id });
    await client.invalidateQueries({ queryKey: ["library"] });
  }

  function clearFilters() {
    setPersonId("");
    setPlace("");
    setFromYear("");
    setToYear("");
    setScopes(["family", "private", "selected"]);
    if (album) void navigate({ search: (prev) => ({ ...prev, album: undefined }) });
  }

  const filters = (
    <FilterPanel
      people={taggedPeople}
      personId={personId}
      setPersonId={setPersonId}
      years={years}
      fromYear={fromYear}
      toYear={toYear}
      setFromYear={setFromYear}
      setToYear={setToYear}
      places={places}
      place={place}
      setPlace={setPlace}
      scopes={scopes}
      setScopes={setScopes}
      onClear={clearFilters}
    />
  );

  return (
    <div>
      <PageHeader
        kicker="Бидний өчигдөр, өнөөдөр"
        title={album || "Дурсамжийн сан"}
        lede={`${CLAN_GENITIVE} ${memories.length.toLocaleString("en-US")} дурсамж. Дахин нээх түүх үргэлж бий.`}
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => setAlbumDialog(true)}>
            <FolderPlus size={16} aria-hidden /> Цомог үүсгэх
          </button>
        }
      />

      <label className="card mb-4 flex items-center gap-3 px-4">
        <Search size={18} className="text-muted" aria-hidden />
        <span className="sr-only">Хайх</span>
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Хүн, газар, он эсвэл дурсамжаар хайх..."
          className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
        />
        {query ? (
          <button type="button" onClick={() => setQuery("")} aria-label="Цэвэрлэх" className="text-muted">
            <X size={16} aria-hidden />
          </button>
        ) : (
          <kbd className="hidden rounded border border-line px-1.5 text-[11px] text-muted sm:block">⌘ K</kbd>
        )}
      </label>

      <div className="nav-scroll -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip active={kind === "all"} onClick={() => setKind("all")}>
          Бүгд · {base.length.toLocaleString("en-US")}
        </Chip>
        {KINDS.map((item) => (
          <Chip key={item} active={kind === item} onClick={() => setKind(item)}>
            {KIND_CHIP[item]} · {base.filter((m) => m.kind === item).length}
          </Chip>
        ))}
        <Chip active={kind === "saved"} onClick={() => setKind("saved")}>
          Хадгалсан · {base.filter((m) => m.saved).length}
        </Chip>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {kind === "all" ? "Бүх дурсамж" : kind === "saved" ? "Хадгалсан" : KIND_CHIP[kind]} ·{" "}
              {filtered.length.toLocaleString("en-US")}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={cn("btn btn-secondary lg:hidden", activeFilters ? "border-accent text-accent" : "")}
                onClick={() => setFiltersOpen(true)}
              >
                <SlidersHorizontal size={15} aria-hidden /> Шүүлтүүр
              </button>
              <label className="sr-only" htmlFor="sort">
                Эрэмбэ
              </label>
              <select
                id="sort"
                value={sort}
                onChange={(event) => setSort(event.target.value as Sort)}
                className="control h-10 min-h-0 w-auto border-transparent bg-transparent text-sm"
              >
                <option value="recent">Сүүлд нэмсэн</option>
                <option value="newest">Шинэ огноо</option>
                <option value="oldest">Хуучин огноо</option>
              </select>
              <div className="hidden rounded-md border border-line bg-card p-0.5 sm:flex">
                <button
                  type="button"
                  aria-label="Хүснэгт"
                  aria-pressed={layout === "grid"}
                  onClick={() => setLayout("grid")}
                  className={cn("grid h-8 w-8 place-items-center rounded", layout === "grid" ? "bg-accent-soft text-accent" : "text-muted")}
                >
                  <LayoutGrid size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Жагсаалт"
                  aria-pressed={layout === "list"}
                  onClick={() => setLayout("list")}
                  className={cn("grid h-8 w-8 place-items-center rounded", layout === "list" ? "bg-accent-soft text-accent" : "text-muted")}
                >
                  <List size={16} aria-hidden />
                </button>
              </div>
            </div>
          </div>

          {library.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="skeleton h-72 rounded-xl" />
              ))}
            </div>
          ) : visible.length ? (
            <div className={cn("grid gap-4", layout === "grid" ? "sm:grid-cols-2 xl:grid-cols-3" : "")}>
              {visible.map((memory) => (
                <MemoryCard key={memory.id} memory={memory} layout={layout} onToggleSave={onToggleSave} />
              ))}
            </div>
          ) : (
            <Empty title={memories.length ? "Тохирох дурсамж олдсонгүй" : "Одоохондоо дурсамж алга"}>
              {memories.length ? (
                <button type="button" className="link" onClick={clearFilters}>
                  Шүүлтүүр цэвэрлэх
                </button>
              ) : (
                <Link to="/memories/new" className="link">
                  Анхны дурсамжаа нэмэх <ArrowRight size={14} aria-hidden />
                </Link>
              )}
            </Empty>
          )}

          {filtered.length > PAGE_SIZE ? (
            <nav aria-label="Хуудас" className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted tabular-nums">
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} / {filtered.length} дурсамж
              </p>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: pages }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-current={n === page ? "page" : undefined}
                      onClick={() => setPage(n)}
                      className={cn(
                        "grid h-9 w-9 place-items-center rounded-full text-sm tabular-nums",
                        n === page ? "bg-accent text-accent-fg" : "border border-line bg-card",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                <button
                  type="button"
                  className="btn btn-secondary rounded-full"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  Дараах <ArrowRight size={14} aria-hidden />
                </button>
              </div>
            </nav>
          ) : null}
        </section>

        <aside className="hidden content-start gap-4 lg:grid">
          {filters}
          <Albums albums={albums} active={album} />
          <p className="flex gap-2 px-1 text-xs text-muted">
            <Lock size={13} className="mt-0.5 shrink-0" aria-hidden /> Зөвхөн танд хандах эрх олгосон дурсамжууд энд харагдана.
          </p>
        </aside>
      </div>

      {filtersOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Шүүлтүүр">
          <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Хаах" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 grid max-h-[85vh] gap-4 overflow-y-auto rounded-t-2xl bg-paper p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {filters}
            <Albums albums={albums} active={album} />
            <button type="button" className="btn btn-primary btn-lg" onClick={() => setFiltersOpen(false)}>
              {filtered.length} дурсамж харах
            </button>
          </div>
        </div>
      ) : null}

      {albumDialog ? <AlbumDialog onClose={() => setAlbumDialog(false)} /> : null}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip shrink-0 tabular-nums" aria-pressed={active} onClick={onClick}>
      {children}
    </button>
  );
}

function FilterPanel(props: {
  people: PublicPerson[];
  personId: string;
  setPersonId: (v: string) => void;
  years: number[];
  fromYear: string;
  toYear: string;
  setFromYear: (v: string) => void;
  setToYear: (v: string) => void;
  places: string[];
  place: string;
  setPlace: (v: string) => void;
  scopes: Visibility[];
  setScopes: (v: Visibility[]) => void;
  onClear: () => void;
}) {
  const span = props.years.length ? `${props.years[0]} — ${props.years[props.years.length - 1]}` : "Бүх он";
  return (
    <div className="card grid gap-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Нарийвчлан хайх</h2>
        <SlidersHorizontal size={16} className="text-muted" aria-hidden />
      </div>
      <label className="grid gap-1.5 text-xs text-muted">
        Хүмүүс
        <select className="control text-sm" value={props.personId} onChange={(e) => props.setPersonId(e.target.value)}>
          <option value="">Бүх гишүүн</option>
          {props.people.map((person) => (
            <option key={person.id} value={person.id}>
              {fullName(person)}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-1.5 text-xs text-muted">
        <legend className="mb-1.5">Хугацаа · {span}</legend>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Эхлэх он" className="control text-sm" value={props.fromYear} onChange={(e) => props.setFromYear(e.target.value)}>
            <option value="">Эхнээс</option>
            {props.years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select aria-label="Дуусах он" className="control text-sm" value={props.toYear} onChange={(e) => props.setToYear(e.target.value)}>
            <option value="">Одоог хүртэл</option>
            {props.years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-xs text-muted">
        Газар
        <select className="control text-sm" value={props.place} onChange={(e) => props.setPlace(e.target.value)}>
          <option value="">Бүх газар</option>
          {props.places.map((place) => (
            <option key={place} value={place}>
              {place}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-xs text-muted">Харагдах хүрээ</legend>
        {(["family", "private", "selected"] as Visibility[]).map((scope) => (
          <label key={scope} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--color-accent)]"
              checked={props.scopes.includes(scope)}
              onChange={(event) =>
                props.setScopes(
                  event.target.checked ? [...props.scopes, scope] : props.scopes.filter((item) => item !== scope),
                )
              }
            />
            {VISIBILITY_LABEL[scope]}
          </label>
        ))}
      </fieldset>
      <button type="button" className="link w-fit" onClick={props.onClear}>
        Шүүлтүүр цэвэрлэх
      </button>
    </div>
  );
}

function Albums({ albums, active }: { albums: [string, number][]; active: string }) {
  if (!albums.length) return null;
  return (
    <div className="grid gap-3 rounded-xl bg-sand p-4">
      <h2 className="font-display text-lg">Бидний цомгууд</h2>
      <ul className="grid gap-1">
        {albums.slice(0, 6).map(([name, count]) => (
          <li key={name}>
            <Link
              to="/memories"
              search={{ album: active === name ? undefined : name }}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm hover:bg-card/60",
                active === name ? "bg-card font-semibold" : "",
              )}
            >
              <Folder size={15} aria-hidden />
              <span className="flex-1 truncate">{name}</span>
              <span className="text-xs text-muted tabular-nums">{count}</span>
            </Link>
          </li>
        ))}
      </ul>
      {active ? (
        <Link to="/memories" search={{}} className="link">
          Бүх цомог үзэх <ArrowRight size={14} aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

function AlbumDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    void navigate({ to: "/memories/new", search: { album: name.trim() } });
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Цомог үүсгэх">
      <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Хаах" onClick={onClose} />
      <form onSubmit={submit} className="card relative grid w-full max-w-sm gap-4 p-5">
        <h2 className="font-display text-xl">Шинэ цомог</h2>
        <p className="text-sm text-muted">Цомгоо нэрлээд эхний дурсамжаа нэмнэ. Дараа нь бусад дурсамжаа энэ цомогт оруулж болно.</p>
        <input className="control" autoFocus required placeholder="Жишээ нь: Зуны аялал" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Болих
          </button>
          <button type="submit" className="btn btn-primary">
            Үргэлжлүүлэх
          </button>
        </div>
      </form>
    </div>
  );
}
