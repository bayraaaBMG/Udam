import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { TreeView } from "@/components/tree-view";
import { Note, PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import { generationCount } from "@/lib/clan/dates";
import { fullName, norm, years } from "@/lib/clan/format";
import { useClan } from "@/components/shell";

export const Route = createFileRoute("/tree")({
  loader: () => getPortal(),
  component: TreePage,
});

function TreePage() {
  const { people } = Route.useLoaderData();
  const { membership } = useClan();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"tree" | "list">("tree");
  const { map } = useMemo(() => generationCount(people), [people]);
  const needle = norm(query.trim());
  const filtered = people.filter((person) => !needle || norm(fullName(person)).includes(needle));
  const groups = new Map<number, typeof people>();
  for (const person of filtered) {
    const gen = map.get(person.id) ?? 0;
    groups.set(gen, [...(groups.get(gen) ?? []), person]);
  }
  const editor = membership?.status === "admin" || membership?.status === "member";

  return (
    <div className="grid gap-6">
      <PageHeader
        kicker="Модуль 1"
        title="Ургийн мод"
        lede="Өвгөөс үр сад хүртэл салбарлана. Томруулж, чирж хөдөлгөж, эсвэл жагсаалтаар уншина."
      />
      <Note>Карт дээр дарж тухайн хүний хуудсыг нээнэ. Хань ижил нь хажууд нь харагдана.</Note>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className="control"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Нэрээр хайх"
          aria-label="Нэрээр хайх"
        />
        <div className="flex gap-2">
          <button type="button" className={`btn ${mode === "tree" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("tree")}>
            Мод
          </button>
          <button type="button" className={`btn ${mode === "list" ? "btn-primary" : "btn-secondary"}`} onClick={() => setMode("list")}>
            Жагсаалт
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to="/kin" search={{ ego: "", other: "" }} className="btn btn-secondary w-fit">
          Хамаарал тооцох
        </Link>
        {editor ? (
          <Link to="/admin" search={{ person: "" }} className="btn btn-secondary w-fit">
            Хүн нэмэх, холбоос засах
          </Link>
        ) : null}
      </div>
      {mode === "tree" ? (
        <TreeView people={people} query={query} />
      ) : (
        <div className="grid gap-8">
          {[...groups.keys()].sort((a, b) => a - b).map((gen) => (
            <section key={gen}>
              <h2 className="mb-3 font-display text-2xl">{gen + 1}-р үе</h2>
              <ul className="divide-y divide-line border-y border-line">
                {(groups.get(gen) ?? []).map((person) => (
                  <li key={person.id}>
                    <Link
                      to="/people/$personId"
                      params={{ personId: String(person.id) }}
                      className="grid gap-1 py-4"
                    >
                      <span className="font-display text-2xl">{fullName(person)}</span>
                      <span className="text-muted">
                        {years(person.birthDate, person.deathDate)}
                        {person.residence ? ` · ${person.residence}` : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {filtered.length === 0 ? <p className="text-muted">Ийм нэр алга.</p> : null}
        </div>
      )}
    </div>
  );
}
