import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize, Minimize, Minus, Plus } from "lucide-react";
import { fullName, norm } from "@/lib/clan/format";
import { CARD_H, CARD_W, layoutTree, linkPath, SPOUSE_GAP } from "@/lib/clan/tree";
import type { PublicPerson } from "@/lib/clan/types";
import { Avatar, cn } from "./ui";

const MIN = 0.3;
const MAX = 1.8;

export function TreeView({
  people,
  query = "",
  selectedId,
  onSelect,
  label,
  meId,
}: {
  people: PublicPerson[];
  query?: string;
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Second line under the name, e.g. "1950 · Өвөө". */
  label: (person: PublicPerson) => string;
  meId?: number | null;
}) {
  const [focusId] = useState(selectedId);
  const layout = useMemo(() => layoutTree(people), [people]);
  const byId = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const frame = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 16, y: 16 });
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const needle = norm(query.trim());

  function fit() {
    const el = viewport.current;
    if (!el) return;
    const next = Math.min(1, (el.clientWidth - 32) / layout.width, (el.clientHeight - 32) / layout.height);
    const s = Number.isFinite(next) && next > 0 ? Math.max(MIN, next) : 1;
    setScale(s);
    setPan({ x: Math.max(16, (el.clientWidth - layout.width * s) / 2), y: 16 });
  }

  /** Readable zoom, centred on the focus person (selected or you); whole tree if it already fits. */
  function focus() {
    const el = viewport.current;
    if (!el) return;
    const whole = Math.min(1, (el.clientWidth - 32) / layout.width, (el.clientHeight - 32) / layout.height);
    if (whole >= 0.7) return fit();
    const s = 0.8;
    const target = focusId ?? selectedId ?? meId ?? null;
    const node = layout.nodes.find((n) => n.personId === target || n.spouseId === target);
    if (!node) {
      setScale(s);
      setPan({ x: (el.clientWidth - layout.width * s) / 2, y: 16 });
      return;
    }
    const offset = node.spouseId === target ? CARD_W + SPOUSE_GAP : 0;
    const cx = (node.x + offset + CARD_W / 2) * s;
    const cy = (node.y + CARD_H / 2) * s;
    setScale(s);
    setPan({ x: el.clientWidth / 2 - cx, y: el.clientHeight / 2 - cy });
  }

  useEffect(() => {
    focus();
    // Refit once per layout size (branch switch) and when entering/leaving fullscreen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.width, layout.height, full, meId]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      setScale((current) => {
        const next = Math.min(MAX, Math.max(MIN, current * (event.deltaY > 0 ? 0.92 : 1.08)));
        // Zoom toward the cursor.
        setPan((p) => ({ x: cx - ((cx - p.x) * next) / current, y: cy - ((cy - p.y) * next) / current }));
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function zoomBy(factor: number) {
    const el = viewport.current;
    const cx = (el?.clientWidth ?? 0) / 2;
    const cy = (el?.clientHeight ?? 0) / 2;
    setScale((current) => {
      const next = Math.min(MAX, Math.max(MIN, current * factor));
      setPan((p) => ({ x: cx - ((cx - p.x) * next) / current, y: cy - ((cy - p.y) * next) / current }));
      return next;
    });
  }

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.().catch(() => undefined);
  }

  function hit(id: number) {
    if (!needle) return true;
    const person = byId.get(id);
    return person ? norm(fullName(person)).includes(needle) : false;
  }

  return (
    <div ref={frame} className={cn("relative bg-card", full ? "h-screen w-screen" : "")}>
      <div
        ref={viewport}
        className={cn("tree-grid relative touch-none overflow-hidden select-none", full ? "h-full" : "tree-stage")}
        aria-label="Ургийн мод. Чирж хөдөлгөж, томруулна."
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y, moved: false };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (!start.moved && Math.hypot(dx, dy) > 5) {
            start.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (start.moved) setPan({ x: start.px + dx, y: start.py + dy });
        }}
        onPointerUp={() => {
          // Keep `moved` visible to the click handler that fires right after.
          setTimeout(() => (drag.current = null), 0);
        }}
      >
        <div
          className="absolute top-0 left-0"
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: "0 0",
          }}
        >
          <svg className="pointer-events-none absolute top-0 left-0 text-faint" width={layout.width} height={layout.height}>
            {layout.links.map((link) => (
              <path key={`${link.parentX}-${link.childTop}`} d={linkPath(link)} fill="none" stroke="currentColor" strokeWidth={1.25} />
            ))}
            {layout.nodes
              .filter((node) => node.spouseId != null)
              .map((node) => (
                <line
                  key={`sp-${node.personId}`}
                  x1={node.x + CARD_W}
                  x2={node.x + CARD_W + SPOUSE_GAP}
                  y1={node.y + CARD_H / 2}
                  y2={node.y + CARD_H / 2}
                  stroke="currentColor"
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                />
              ))}
          </svg>
          {layout.nodes.flatMap((node) => {
            const ids = node.spouseId != null ? [node.personId, node.spouseId] : [node.personId];
            return ids.map((id, index) => {
              const person = byId.get(id);
              if (!person) return null;
              const selected = selectedId === id;
              const dim = Boolean(needle) && !hit(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (drag.current?.moved) return;
                    onSelect(id);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "absolute flex items-center gap-2.5 rounded-lg border px-2.5 text-left transition-[box-shadow,opacity] hover:shadow-md",
                    selected ? "border-accent bg-accent-soft shadow-md ring-1 ring-accent" : "border-line bg-card",
                    needle && !dim ? "ring-2 ring-gold" : "",
                  )}
                  style={{
                    left: node.x + index * (CARD_W + SPOUSE_GAP),
                    top: node.y,
                    width: CARD_W,
                    height: CARD_H,
                    opacity: dim ? 0.3 : 1,
                  }}
                >
                  <Avatar name={person.givenName} seed={person.id} size={34} className={person.deathDate ? "grayscale" : ""} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">
                      {person.givenName}
                      {meId === person.id ? <span className="ml-1 font-normal text-accent">(Та)</span> : null}
                    </span>
                    <span className="block truncate text-[11px] text-muted tabular-nums">{label(person)}</span>
                  </span>
                </button>
              );
            });
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
        <p className="text-xs text-muted">Гишүүн сонгож түүх, хандах эрхийг үзнэ.</p>
        <div className="flex items-center gap-1 rounded-md border border-line bg-card p-0.5">
          <button type="button" className="grid h-7 w-7 place-items-center rounded hover:bg-paper" onClick={() => zoomBy(1 / 1.2)} aria-label="Жижигрүүлэх">
            <Minus size={14} aria-hidden />
          </button>
          <button type="button" className="min-w-12 text-xs tabular-nums hover:underline" onClick={fit} title="Багтаах">
            {Math.round(scale * 100)}%
          </button>
          <button type="button" className="grid h-7 w-7 place-items-center rounded hover:bg-paper" onClick={() => zoomBy(1.2)} aria-label="Томруулах">
            <Plus size={14} aria-hidden />
          </button>
          <button type="button" className="grid h-7 w-7 place-items-center rounded hover:bg-paper" onClick={toggleFull} aria-label={full ? "Бүтэн дэлгэцээс гарах" : "Бүтэн дэлгэц"}>
            {full ? <Minimize size={14} aria-hidden /> : <Maximize size={14} aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  );
}
