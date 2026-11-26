import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { fullName, norm } from "@/lib/clan/format";
import type { PublicPerson } from "@/lib/clan/types";
import { Avatar } from "./ui";

/** Removable person chips plus a searchable "+" picker. */
export function PeoplePicker({
  people,
  selected,
  onChange,
  addLabel,
}: {
  people: PublicPerson[];
  selected: number[];
  onChange: (ids: number[]) => void;
  addLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const options = useMemo(() => {
    const needle = norm(query.trim());
    return people
      .filter((p) => !selected.includes(p.id))
      .filter((p) => !needle || norm(fullName(p)).includes(needle))
      .slice(0, 40);
  }, [people, selected, query]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative flex flex-wrap items-center gap-2">
      {selected.map((id) => {
        const person = byId.get(id);
        if (!person) return null;
        return (
          <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-1 pr-2 pl-1 text-[13px]">
            <Avatar name={person.givenName} seed={person.id} size={22} />
            {person.givenName}
            <button
              type="button"
              onClick={() => onChange(selected.filter((item) => item !== id))}
              className="grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-paper-2"
              aria-label={`${person.givenName} хасах`}
            >
              <X size={12} aria-hidden />
            </button>
          </span>
        );
      })}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-faint text-muted hover:border-accent hover:text-accent"
        aria-label={addLabel}
        aria-expanded={open}
      >
        <Plus size={15} aria-hidden />
      </button>
      {open ? (
        <div className="card absolute top-full left-0 z-30 mt-2 grid w-72 max-w-[calc(100vw-2rem)] gap-1 p-2">
          <label className="flex items-center gap-2 rounded-md border border-line px-2">
            <Search size={14} className="text-muted" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Нэрээр хайх"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>
          <ul className="max-h-60 overflow-y-auto">
            {options.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-paper"
                  onClick={() => {
                    onChange([...selected, person.id]);
                    setQuery("");
                  }}
                >
                  <Avatar name={person.givenName} seed={person.id} size={24} />
                  <span className="min-w-0 flex-1 truncate">{fullName(person)}</span>
                  <span className="text-xs text-muted tabular-nums">{person.birthDate?.slice(0, 4) ?? ""}</span>
                </button>
              </li>
            ))}
            {!options.length ? <li className="px-2 py-2 text-sm text-muted">Олдсонгүй</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
