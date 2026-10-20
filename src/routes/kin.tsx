import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Field, Note, PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import { fullName, norm, years } from "@/lib/clan/format";
import { KIN_GROUPS, kinGroup, relate, relationsOf } from "@/lib/clan/kinship";
import type { PublicPerson } from "@/lib/clan/types";

export const Route = createFileRoute("/kin")({
  validateSearch: (search: Record<string, unknown>) => ({
    ego: typeof search.ego === "string" ? search.ego : "",
    other: typeof search.other === "string" ? search.other : "",
  }),
  loader: () => getPortal(),
  component: KinPage,
});

function KinPage() {
  const portal = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState("");
  const people = useMemo(
    () => [...portal.people].sort((a, b) => fullName(a).localeCompare(fullName(b), "mn")),
    [portal.people],
  );
  const fresh = search.ego === "" && search.other === "";
  const ego = people.find((person) => String(person.id) === (search.ego || "22")) ?? people[0];
  const other = people.find((person) => String(person.id) === (fresh ? "16" : search.other)) ?? null;

  if (!ego) return <PageHeader title="Мод хоосон" lede="Хамаарал гаргах хүн архивт алга." />;

  const kin = other ? relate(ego, other, portal.people) : null;
  const needle = norm(query.trim());

  function choose(next: { ego?: string; other?: string }) {
    navigate({
      search: {
        ego: next.ego ?? String(ego.id),
        other: next.other ?? (other ? String(other.id) : ""),
      },
    });
  }

  return (
    <div className="grid gap-8">
      <PageHeader
        kicker="Хэн нь хэн бэ"
        title="Хамаарал"
        lede="Хоёр хүнийг сонгоход халх нэршлээр хэлнэ. Ах, эгч, дүүг төрсөн оноор нь ялгана."
      />
      <Note>Авга бол эцгийн ах дүү, нагац бол эхийн ах дүү. Хүүгийн хүүхэд ач, охины хүүхэд зээ.</Note>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-end">
        <Field label="Хэнээс нь">
          <PersonSelect people={people} value={ego.id} onChange={(id) => choose({ ego: id })} />
        </Field>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => other && choose({ ego: String(other.id), other: String(ego.id) })}
          disabled={!other || other.id === ego.id}
        >
          Солих
        </button>
        <Field label="Хэн бэ">
          <PersonSelect
            people={people}
            value={other?.id ?? ""}
            allowEmpty
            onChange={(id) => choose({ other: id })}
          />
        </Field>
      </div>

      <section className="panel grid gap-4">
        {other && kin ? (
          <>
            <p className="text-muted">
              {fullName(ego)} → {fullName(other)}
            </p>
            <h2 className="font-display text-4xl leading-tight sm:text-5xl">{kin.term}</h2>
            <p className="max-w-2xl text-lg">{kin.detail}</p>
            {kin.steps.length > 1 ? (
              <ol className="nav-scroll flex gap-2 overflow-x-auto pb-1">
                {kin.steps.map((step, index) => {
                  const person = portal.people.find((item) => item.id === step.personId);
                  if (!person) return null;
                  return (
                    <li key={`${step.personId}-${index}`} className="flex shrink-0 items-center gap-2">
                      {index > 0 ? (
                        <span className="text-muted" aria-hidden>
                          →
                        </span>
                      ) : null}
                      <Link
                        to="/people/$personId"
                        params={{ personId: String(person.id) }}
                        className="grid min-w-36 rounded-lg border border-line bg-paper px-3 py-2"
                      >
                        <span className="text-sm text-muted">{index === 0 ? "эхлэл" : step.relation}</span>
                        <span className="font-medium">{person.givenName}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            ) : null}
          </>
        ) : (
          <p className="text-lg text-muted">Харьцуулах хүнээ сонгоно уу. Доорх жагсаалтаас дарж болно.</p>
        )}
      </section>

      <div className="grid gap-3">
        <h2 className="font-display text-2xl">Бүх хамаатан</h2>
        <input
          className="control"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Жагсаалтаас нэрээр шүүх"
          aria-label="Жагсаалтаас нэрээр шүүх"
        />
      </div>

      <RelationDirectory
        ego={ego}
        people={portal.people}
        needle={needle}
        activeId={other?.id ?? null}
        onPick={(id) => choose({ other: String(id) })}
      />
    </div>
  );
}

function RelationDirectory({
  ego,
  people,
  needle,
  activeId,
  onPick,
}: {
  ego: PublicPerson;
  people: PublicPerson[];
  needle: string;
  activeId: number | null;
  onPick: (id: number) => void;
}) {
  const rows = useMemo(() => relationsOf(ego, people), [ego, people]);
  const visible = rows.filter((row) => !needle || norm(`${fullName(row.person)} ${row.kin.term}`).includes(needle));
  const grouped = KIN_GROUPS.map((group) => ({
    ...group,
    rows: visible.filter((row) => kinGroup(row.kin) === group.id),
  })).filter((group) => group.rows.length > 0);

  if (grouped.length === 0) return <p className="text-muted">Ийм хүн алга.</p>;

  return (
    <div className="grid gap-8">
      {grouped.map((group) => (
        <section key={group.id}>
          <h3 className="mb-3 font-display text-2xl">{group.title}</h3>
          <ul className="divide-y divide-line border-y border-line">
            {group.rows.map((row) => (
              <li key={row.person.id}>
                <button
                  type="button"
                  onClick={() => onPick(row.person.id)}
                  aria-pressed={row.person.id === activeId}
                  className={`grid w-full gap-1 py-4 text-left ${row.person.id === activeId ? "bg-paper-2" : "hover:bg-paper-2"}`}
                >
                  <span className="font-display text-xl">{row.kin.term}</span>
                  <span>
                    {fullName(row.person)}
                    <span className="text-muted">
                      {years(row.person.birthDate, row.person.deathDate)
                        ? ` · ${years(row.person.birthDate, row.person.deathDate)}`
                        : ""}
                      {row.person.residence ? ` · ${row.person.residence}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PersonSelect({
  people,
  value,
  onChange,
  allowEmpty,
}: {
  people: PublicPerson[];
  value: number | "";
  onChange: (id: string) => void;
  allowEmpty?: boolean;
}) {
  return (
    <select className="control" value={value} onChange={(event) => onChange(event.target.value)}>
      {allowEmpty ? <option value="">Сонгох</option> : null}
      {people.map((person) => (
        <option key={person.id} value={person.id}>
          {fullName(person)}
        </option>
      ))}
    </select>
  );
}
