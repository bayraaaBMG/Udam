import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { fullName, norm, years } from "@/lib/clan/format";
import { layoutTree, linkPath } from "@/lib/clan/tree";
import type { PublicPerson } from "@/lib/clan/types";

export function TreeView({ people, query }: { people: PublicPerson[]; query: string }) {
  const layout = useMemo(() => layoutTree(people), [people]);
  const byId = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const viewport = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 12, y: 12 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const suppress = useRef(false);
  const needle = norm(query.trim());

  function fit() {
    const el = viewport.current;
    if (!el) return;
    const next = Math.min(1, (el.clientWidth - 24) / layout.width, (el.clientHeight - 24) / layout.height);
    setScale(Number.isFinite(next) && next > 0 ? next : 1);
    setPan({ x: 12, y: 12 });
  }

  useEffect(() => {
    fit();
    // Fit once per layout size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.width, layout.height]);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setScale((current) => {
        const next = current * (event.deltaY > 0 ? 0.92 : 1.08);
        return Math.min(1.8, Math.max(0.28, next));
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function matches(id: number) {
    if (!needle) return true;
    const person = byId.get(id);
    if (!person) return false;
    const spouse = person.spouseId ? byId.get(person.spouseId) : undefined;
    const blob = norm(`${fullName(person)} ${spouse ? fullName(spouse) : ""}`);
    return blob.includes(needle);
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => setScale((s) => Math.min(1.8, s * 1.15))}>
          Томруулах
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setScale((s) => Math.max(0.28, s / 1.15))}>
          Жижигрүүлэх
        </button>
        <button type="button" className="btn btn-secondary" onClick={fit}>
          Багтаах
        </button>
      </div>
      <div
        ref={viewport}
        className="tree-stage relative overflow-hidden rounded-xl border border-line bg-card"
        aria-label="Ургийн мод. Чирж хөдөлгөнө."
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.hypot(dx, dy) > 6) suppress.current = true;
          setPan({ x: start.px + dx, y: start.py + dy });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onClickCapture={(event) => {
          if (!suppress.current) return;
          event.preventDefault();
          event.stopPropagation();
          suppress.current = false;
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
          <svg className="pointer-events-none absolute top-0 left-0 text-muted" width={layout.width} height={layout.height}>
            {layout.links.map((link) => (
              <path
                key={`${link.parentX}-${link.childTop}`}
                d={linkPath(link)}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
              />
            ))}
          </svg>
          {layout.nodes.map((node) => {
            const person = byId.get(node.personId);
            const spouse = node.spouseId ? byId.get(node.spouseId) : undefined;
            if (!person) return null;
            const hit = matches(person.id) || (spouse ? matches(spouse.id) : false);
            return (
              <div
                key={person.id}
                className="absolute flex overflow-hidden rounded-lg border border-line bg-card"
                style={{ left: node.x, top: node.y, width: node.w, height: node.h, opacity: needle && !hit ? 0.35 : 1 }}
              >
                <PersonChip person={person} emphasize={Boolean(needle && hit)} />
                {spouse ? <PersonChip person={spouse} emphasize={Boolean(needle && matches(spouse.id))} split /> : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PersonChip({ person, emphasize, split }: { person: PublicPerson; emphasize: boolean; split?: boolean }) {
  return (
    <Link
      to="/people/$personId"
      params={{ personId: String(person.id) }}
      className={`flex min-w-0 flex-1 flex-col justify-center px-3 py-2 ${split ? "border-l border-line" : ""} ${emphasize ? "bg-paper-2" : ""}`}
    >
      <span className="text-sm text-muted tabular-nums">{years(person.birthDate, person.deathDate)}</span>
      <span className="font-display text-base leading-tight">{fullName(person)}</span>
      <span className="truncate text-sm text-muted">{person.residence ?? person.birthPlace ?? ""}</span>
    </Link>
  );
}
