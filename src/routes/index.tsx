import { createFileRoute, Link } from "@tanstack/react-router";
import { generationCount, upcomingMarks, type AgendaItem } from "@/lib/clan/dates";
import { EVENT_LABEL, formatMnDate, fullName, years } from "@/lib/clan/format";
import { getPortal } from "@/lib/clan/api";
import { Note } from "@/components/ui";

export const Route = createFileRoute("/")({
  loader: () => getPortal(),
  component: Home,
});

function Home() {
  const portal = Route.useLoaderData();
  const generations = generationCount(portal.people);
  const living = portal.people.filter((person) => person.birthDate && !person.deathDate);
  const elders = [...living].sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? "")).slice(0, 4);
  const upcoming = upcomingMarks(portal.today, portal.people, portal.events).slice(0, 5);
  const hero = portal.photos.find((photo) => photo.imagePath === "/media/steppe.jpg") ?? portal.photos[0];

  return (
    <div className="grid gap-12">
      <section className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="grid gap-4">
          <p className="text-sm font-medium text-accent">Хуурч овог</p>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">Үе дамжсан ургийн сан</h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted">
            Өвөг дээдсээс өнөөгийн үр сад хүртэлх мод, дурсамж, зарлал, цомог. Гэр бүлийн утас, хаяг зөвхөн баталгаажсан гишүүдэд харагдана.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/tree" className="btn btn-primary">
              Ургийн мод нээх
            </Link>
            <Link to="/heritage" className="btn btn-secondary">
              Түүх унших
            </Link>
          </div>
          <Note>Эхлэлийн мод бол жишээ архив. Жинхэнэ нэр, огноог гишүүн нэмж, админ засна.</Note>
        </div>
        {hero?.imagePath ? (
          <figure className="overflow-hidden rounded-xl border border-line bg-card">
            <img src={hero.imagePath} alt="Хөвсгөлийн тал, цагаан гэр" className="frame-wide w-full object-cover" />
            <figcaption className="px-4 py-3 text-sm text-muted">{hero.caption}</figcaption>
          </figure>
        ) : null}
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
        <Stat label="Хүн" value={String(portal.people.length)} />
        <Stat label="Үе" value={String(generations.count)} />
        <Stat label="Амьд" value={String(living.length)} />
        <Stat label="Түүх" value={String(portal.stories.length)} />
      </section>

      <section className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="mb-4 font-display text-2xl">Ойртсон өдрүүд</h2>
          <ul className="divide-y divide-line border-y border-line">
            {upcoming.map((item) => (
              <li key={`${item.date}-${item.title}`}>
                {item.href.startsWith("/people/") ? (
                  <Link
                    to="/people/$personId"
                    params={{ personId: item.href.slice("/people/".length) }}
                    className="grid gap-1 py-4 hover:bg-paper-2"
                  >
                    <Agenda item={item} />
                  </Link>
                ) : (
                  <Link to="/calendar" className="grid gap-1 py-4 hover:bg-paper-2">
                    <Agenda item={item} />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-4 font-display text-2xl">Ахмад үе</h2>
          <ul className="divide-y divide-line border-y border-line">
            {elders.map((person) => (
              <li key={person.id}>
                <Link
                  to="/people/$personId"
                  params={{ personId: String(person.id) }}
                  className="grid gap-1 py-4 hover:bg-paper-2"
                >
                  <span className="font-display text-xl">{fullName(person)}</span>
                  <span className="text-muted">
                    {years(person.birthDate, person.deathDate)}
                    {person.residence ? ` · ${person.residence}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Door to="/heritage" title="Өв соёл" text="Овгийн гарвал, ахмадын дурсамж, алдарт хүмүүс." />
        <Door to="/news" title="Мэдээ, зарлал" text="Уулзалт, дурсгал, овгийнхоо анхаарах мэдээ." />
        <Door to="/gallery" title="Цомог" text="Нутгийн зураг, хуур, эсгий. Үе, үйл явдлаар шүүнэ." />
        <Door to="/kin" title="Хэн нь хэн бэ" text="Аав, авга, үеэл, ач зээ, бэр, хүргэнийг модноос гаргана." />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card px-4 py-5">
      <p className="font-display text-3xl tabular-nums">{value}</p>
      <p className="text-muted">{label}</p>
    </div>
  );
}

function Door({ to, title, text }: { to: "/heritage" | "/news" | "/gallery" | "/kin"; title: string; text: string }) {
  const className = "panel grid gap-2 transition-colors duration-200 hover:bg-paper-2";
  const body = (
    <>
      <span className="font-display text-2xl">{title}</span>
      <span className="text-muted">{text}</span>
    </>
  );
  if (to === "/kin") {
    return (
      <Link to="/kin" search={{ ego: "", other: "" }} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <Link to={to} className={className}>
      {body}
    </Link>
  );
}

function Agenda({ item }: { item: AgendaItem }) {
  const label = item.kind in EVENT_LABEL ? EVENT_LABEL[item.kind as keyof typeof EVENT_LABEL] : "";
  return (
    <>
      <span className="text-sm text-muted tabular-nums">
        {formatMnDate(item.date)}
        {label ? ` · ${label}` : ""}
      </span>
      <span className="font-display text-xl">{item.title}</span>
      {item.detail ? <span className="text-muted">{item.detail}</span> : null}
    </>
  );
}
