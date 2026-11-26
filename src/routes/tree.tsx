import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowRight, MoreHorizontal, Network, Search, Sparkles, UserPlus } from "lucide-react";
import { AccessTable, StewardshipCard } from "@/components/governance";
import { useClan } from "@/components/shell";
import { TreeView } from "@/components/tree-view";
import { Avatar, cn, PageHeader } from "@/components/ui";
import { getContacts, getPortal } from "@/lib/clan/api";
import { generationCount } from "@/lib/clan/dates";
import { formatMnDate, fullName, norm, years } from "@/lib/clan/format";
import { useGovernance, useIsMember, useLibrary } from "@/lib/clan/hooks";
import { relate } from "@/lib/clan/kinship";
import { branchOf } from "@/lib/clan/tree";
import type { Governance, PublicPerson } from "@/lib/clan/types";

type Tab = "tree" | "members" | "access";

export const Route = createFileRoute("/tree")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; person?: string } => ({
    tab: search.tab === "members" || search.tab === "access" ? search.tab : undefined,
    person: typeof search.person === "string" && search.person ? search.person : undefined,
  }),
  loader: () => getPortal(),
  component: TreePage,
});

const GEN_WORD = ["", "Нэг", "Хоёр", "Гурван", "Дөрвөн", "Таван", "Зургаан", "Долоон", "Найман", "Есөн", "Арван"];

function TreePage() {
  const { people } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/tree" });
  const { membership } = useClan();
  const tab: Tab = search.tab ?? "tree";
  const generations = useMemo(() => generationCount(people).count, [people]);
  const editor = membership?.status === "admin" || membership?.status === "member";

  const tabs: { id: Tab; label: string }[] = [
    { id: "tree", label: "Угийн мод" },
    { id: "members", label: `Гишүүд · ${people.length}` },
    { id: "access", label: "Хандалт ба залгамжлал" },
  ];

  return (
    <div>
      <PageHeader
        kicker={`${GEN_WORD[generations] ?? generations} үеийг холбох нэгэн түүх`}
        title="Бидний уг, бидний үргэлжлэл"
        lede="Хүн бүрийн түүхийг холбож, сангийнхаа ирээдүйг хамтдаа төлөвлөнө."
        actions={
          editor ? (
            <Link to="/admin" search={{ person: "" }} className="btn btn-secondary">
              <UserPlus size={16} aria-hidden /> Гишүүн нэмэх
            </Link>
          ) : null
        }
      />
      <nav className="nav-scroll mb-6 flex gap-6 overflow-x-auto border-b border-line" aria-label="Угийн модны хэсэг">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => void navigate({ search: (prev) => ({ ...prev, tab: item.id === "tree" ? undefined : item.id }) })}
            className={cn(
              "-mb-px shrink-0 border-b-2 pb-2.5 text-sm",
              tab === item.id ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {tab === "tree" ? <TreeTab people={people} /> : tab === "members" ? <MembersTab people={people} /> : <AccessTab people={people} />}
    </div>
  );
}

function useMe(people: PublicPerson[]) {
  const { membership } = useClan();
  return membership?.personId ? people.find((p) => p.id === membership.personId) : undefined;
}

function TreeTab({ people }: { people: PublicPerson[] }) {
  const search = Route.useSearch();
  const me = useMe(people);
  const { member } = useIsMember();
  const governance = useGovernance();
  const [query, setQuery] = useState("");
  const [rootId, setRootId] = useState<string>("");
  const [selectedId, setSelectedId] = useState<number | null>(search.person ? Number(search.person) : null);
  const selected = people.find((p) => p.id === (selectedId ?? me?.id ?? -1)) ?? null;

  // Branch choices: everyone whose line has descendants, eldest first.
  const branches = useMemo(
    () =>
      people
        .filter((p) => people.some((c) => c.fatherId === p.id || c.motherId === p.id) && (p.gender !== "female" || !p.spouseId))
        .sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? "")),
    [people],
  );
  const shown = useMemo(() => (rootId ? branchOf(Number(rootId), people) : people), [rootId, people]);
  const shownGens = useMemo(() => generationCount(shown).count, [shown]);
  const allGens = useMemo(() => generationCount(people).count, [people]);

  const label = useMemo(() => {
    const cache = new Map<number, string>();
    return (person: PublicPerson) => {
      const hit = cache.get(person.id);
      if (hit != null) return hit;
      const year = person.birthDate?.slice(0, 4) ?? "";
      let rel = "";
      if (me && me.id === person.id) rel = "Та";
      else if (me) {
        const kin = relate(me, person, people);
        if (kin.kind !== "none") rel = kin.term.charAt(0).toUpperCase() + kin.term.slice(1);
      }
      const text = [year, rel].filter(Boolean).join(" · ");
      cache.set(person.id, text);
      return text;
    };
  }, [me, people]);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="grid min-w-0 content-start gap-5">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Network size={16} className="text-accent" aria-hidden />
              <span className="sr-only">Салаа</span>
              <select
                value={rootId}
                onChange={(e) => setRootId(e.target.value)}
                className="max-w-[14rem] cursor-pointer appearance-none bg-transparent pr-1 font-semibold outline-none"
              >
                <option value="">Бүх салаа</option>
                {branches.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.givenName}-ийн салаа
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line px-2 sm:max-w-56">
              <Search size={14} className="text-muted" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Нэрээр хайх"
                aria-label="Нэрээр хайх"
                className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
            <span className="ml-auto text-xs text-muted tabular-nums">
              {shown.length} / {people.length} гишүүн · {rootId ? shownGens : allGens} үе
            </span>
          </div>
          <TreeView people={shown} query={query} selectedId={selected?.id ?? null} onSelect={setSelectedId} label={label} meId={me?.id} />
        </section>
        {member && governance.data ? (
          <div className="hidden lg:block">
            <AccessTable governance={governance.data} />
          </div>
        ) : null}
      </div>

      <aside className="grid content-start gap-4">
        {selected ? <SelectedMember person={selected} people={people} me={me} governance={governance.data ?? null} /> : null}
        {member && governance.data ? (
          <>
            <StewardshipCard governance={governance.data} people={people} compact />
            <div className="lg:hidden">
              <AccessTable governance={governance.data} />
            </div>
            <section className="card flex gap-3 p-4">
              <Sparkles size={17} className="mt-0.5 shrink-0 text-gold" aria-hidden />
              <div>
                <h2 className="text-sm font-semibold">AI туслахын зөвшөөрөл тусдаа</h2>
                <p className="text-xs text-muted">Бичлэг эзэмшигч зөвшөөрсөн үед л тухайн дурсамжийг AI туслахад ашиглана.</p>
              </div>
            </section>
          </>
        ) : !member ? (
          <section className="card grid gap-2 p-4">
            <h2 className="font-display text-lg">Сангийн залгамжлал</h2>
            <p className="text-sm text-muted">Залгамжлал, хандах эрхийн төлөвлөгөө зөвхөн баталгаажсан гишүүдэд харагдана.</p>
            <Link to="/join" className="link">
              Удам холбох <ArrowRight size={14} aria-hidden />
            </Link>
          </section>
        ) : null}
      </aside>
    </div>
  );
}

const ROLE: Record<string, { title: string; text: string }> = {
  admin: { title: "Сангийн зохицуулагч", text: "Дурсамж, гишүүдийг зохион байгуулна" },
  member: { title: "Гэр бүлийн гишүүн", text: "Дурсамж нэмж, хуваалцана" },
};

function SelectedMember({
  person,
  people,
  me,
  governance,
}: {
  person: PublicPerson;
  people: PublicPerson[];
  me?: PublicPerson;
  governance: Governance | null;
}) {
  const library = useLibrary();
  const count = (library.data?.memories ?? []).filter((m) => m.peopleIds.includes(person.id)).length;
  const linked = governance?.linked.find((item) => item.personId === person.id);
  const role = linked ? ROLE[linked.status] : null;
  const child = person.gender === "female" ? "охин" : person.gender === "male" ? "хүү" : "хүүхэд";
  const lineage = person.patronymic ? `${person.patronymic} ${child}` : person.birthPlace;
  const kin = me && me.id !== person.id ? relate(me, person, people) : null;

  return (
    <section className="card grid gap-4 p-5">
      <div className="flex items-center justify-between">
        <p className="kicker">Сонгосон гишүүн</p>
        <Link
          to="/people/$personId"
          params={{ personId: String(person.id) }}
          className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-paper"
          aria-label="Хүний хуудас"
        >
          <MoreHorizontal size={16} aria-hidden />
        </Link>
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={person.givenName} seed={person.id} size={56} className={person.deathDate ? "grayscale" : ""} />
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight break-words">{fullName(person)}</h2>
          <p className="text-xs text-muted">
            {[person.birthDate ? formatMnDate(person.birthDate) : years(person.birthDate, person.deathDate), lineage].filter(Boolean).join(" · ")}
            {person.deathDate ? ` · ${formatMnDate(person.deathDate)} өөд болсон` : ""}
          </p>
          {kin && kin.kind !== "none" ? <p className="text-xs font-semibold text-accent">Таны {kin.term}</p> : null}
        </div>
      </div>
      <div className="grid grid-cols-[auto_1fr] items-center gap-4 border-t border-line pt-4">
        <div>
          <p className="font-display text-3xl leading-none tabular-nums">{library.data ? count : "—"}</p>
          <p className="mt-1 text-[11px] text-muted">дурсамж</p>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{role?.title ?? (person.deathDate ? "Дурсгалт өвөг" : "Бүртгэлгүй гишүүн")}</p>
          <p className="text-xs text-muted">{role?.text ?? (person.deathDate ? "Түүний дурсамжийг гэр бүл хадгална" : "Сантай холбогдоогүй байна")}</p>
        </div>
      </div>
      <Link to="/memories" search={{ person: String(person.id) }} className="link">
        {person.givenName}-ийн дурсамжууд <ArrowRight size={14} aria-hidden />
      </Link>
    </section>
  );
}

function MembersTab({ people }: { people: PublicPerson[] }) {
  const { member } = useIsMember();
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: () => getContacts(), enabled: member });
  const [query, setQuery] = useState("");
  const { map } = useMemo(() => generationCount(people), [people]);
  const needle = norm(query.trim());
  const rows = people.filter((p) => !needle || norm(fullName(p)).includes(needle));
  const groups = new Map<number, PublicPerson[]>();
  for (const person of rows) {
    const gen = map.get(person.id) ?? 0;
    groups.set(gen, [...(groups.get(gen) ?? []), person]);
  }
  const privateById = new Map((contacts.data?.people ?? []).map((p) => [p.id, p]));

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="card flex min-w-0 flex-1 items-center gap-2 px-3">
          <Search size={16} className="text-muted" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Нэрээр хайх"
            aria-label="Нэрээр хайх"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <Link to="/kin" search={{ ego: "", other: "" }} className="btn btn-secondary">
          Хамаатан тооцоолох
        </Link>
      </div>
      {!member ? <p className="text-sm text-muted">Утас, и-мэйл, хаяг зөвхөн баталгаажсан гишүүнд харагдана.</p> : null}
      {[...groups.keys()]
        .sort((a, b) => a - b)
        .map((gen) => (
          <section key={gen} className="grid gap-3">
            <h2 className="kicker">{gen + 1}-р үе</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(groups.get(gen) ?? []).map((person) => {
                const secret = privateById.get(person.id);
                const contact = secret ? [secret.phone, secret.email].filter(Boolean).join(" · ") : "";
                return (
                  <li key={person.id}>
                    <Link
                      to="/people/$personId"
                      params={{ personId: String(person.id) }}
                      className="card flex items-center gap-3 p-3 hover:border-accent"
                    >
                      <Avatar name={person.givenName} seed={person.id} size={40} className={person.deathDate ? "grayscale" : ""} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{fullName(person)}</span>
                        <span className="block truncate text-xs text-muted">
                          {years(person.birthDate, person.deathDate)}
                          {person.residence ? ` · ${person.residence}` : ""}
                        </span>
                        {contact ? <span className="block truncate text-xs text-accent">{contact}</span> : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      {!rows.length ? <p className="text-sm text-muted">Ийм нэр алга.</p> : null}
    </div>
  );
}

function AccessTab({ people }: { people: PublicPerson[] }) {
  const { member } = useIsMember();
  const governance = useGovernance();
  if (!member) {
    return (
      <section className="card grid max-w-xl gap-2 p-5">
        <h2 className="font-display text-xl">Хандалт ба залгамжлал</h2>
        <p className="text-sm text-muted">Энэ хэсэг зөвхөн баталгаажсан гишүүдэд нээлттэй.</p>
        <Link to="/join" className="link">
          Удам холбох <ArrowRight size={14} aria-hidden />
        </Link>
      </section>
    );
  }
  if (!governance.data) return <div className="skeleton h-72 rounded-2xl" />;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid content-start gap-5">
        <AccessTable governance={governance.data} />
        <section className="card grid gap-2 p-5 text-sm">
          <h2 className="font-display text-xl">Эрх хэрхэн ажилладаг вэ?</h2>
          <ul className="grid list-disc gap-1.5 pl-5 text-muted">
            <li>Дурсамж бүр өөрийн харах хүрээтэй: гэр бүлд нээлттэй, зөвхөн эзэмшигчид, эсвэл сонгосон гишүүдэд.</li>
            <li>Хувийн («Зөвхөн надад») дурсамжийг админ ч харахгүй.</li>
            <li>AI туслах зөвхөн эзэмшигчийн зөвшөөрөлтэй дурсамжийг ашиглана.</li>
            <li>Залгамжлагч баталгаажсан ч хувийн агуулгын эрх автоматаар шилжихгүй.</li>
          </ul>
        </section>
      </div>
      <StewardshipCard governance={governance.data} people={people} />
    </div>
  );
}
