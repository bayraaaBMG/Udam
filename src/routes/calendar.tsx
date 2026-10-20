import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui";
import { getPortal } from "@/lib/clan/api";
import { MONTHS, WEEKDAYS, monthMatrix } from "@/lib/clan/dates";
import { EVENT_LABEL, formatMnDate, fullName } from "@/lib/clan/format";

export const Route = createFileRoute("/calendar")({
  loader: () => getPortal(),
  component: CalendarPage,
});

type Mark = { title: string; kind: string; href: string; personId: number | null };

function CalendarPage() {
  const { today, people, events } = Route.useLoaderData();
  const [year, month] = today.split("-").map(Number);
  const [cursor, setCursor] = useState({ year, month: month - 1 });
  const cells = monthMatrix(cursor.year, cursor.month);
  const marks = useMemo(() => marksFor(cursor.year, cursor.month, people, events), [cursor, people, events]);

  function shift(delta: number) {
    const date = new Date(Date.UTC(cursor.year, cursor.month + delta, 1));
    setCursor({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
  }

  return (
    <div className="grid gap-8">
      <PageHeader
        kicker="Хуанли"
        title="Арга хэмжээ, төрсөн өдөр, дурсгал"
        lede="Уулзалтыг гараар нэмнэ. Амьд хүний төрсөн өдөр, өөд болсон хүний дурсгалын өдөр модноос автоматаар гарна."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl">
          {MONTHS[cursor.month]} {cursor.year}
        </h2>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => shift(-1)}>
            Өмнөх
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => shift(1)}>
            Дараах
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[42rem] grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
          {WEEKDAYS.map((day) => (
            <div key={day} className="bg-paper-2 px-2 py-2 text-center text-sm text-muted">
              {day}
            </div>
          ))}
          {cells.map((day, index) => {
            const iso = day ? `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
            const dayMarks = day ? marks.filter((mark) => mark.date === iso) : [];
            return (
              <div key={`${day ?? "e"}-${index}`} className="min-h-24 bg-card p-2">
                <p className={`tabular-nums ${iso === today ? "font-medium text-accent" : ""}`}>{day ?? ""}</p>
                {dayMarks.map((mark) => (
                  <p key={mark.title} className="mt-1 truncate text-sm text-muted">
                    {mark.title}
                  </p>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <section>
        <h2 className="mb-3 font-display text-2xl">Энэ сарын жагсаалт</h2>
        <ul className="divide-y divide-line border-y border-line">
          {marks.length === 0 ? <li className="py-4 text-muted">Энэ сард тэмдэглэл алга.</li> : null}
          {marks.map((mark) => (
            <li key={`${mark.date}-${mark.title}`} className="grid gap-1 py-4">
              <span className="text-sm text-muted tabular-nums">{formatMnDate(mark.date)}</span>
              {mark.personId ? (
                <Link to="/people/$personId" params={{ personId: String(mark.personId) }} className="text-xl text-accent underline-offset-4 hover:underline">
                  {mark.title}
                </Link>
              ) : (
                <span className="text-xl">{mark.title}</span>
              )}
              <span className="text-muted">{EVENT_LABEL[mark.kind as keyof typeof EVENT_LABEL] ?? mark.kind}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function marksFor(
  year: number,
  monthIndex: number,
  people: { id: number; givenName: string; patronymic: string | null; birthDate: string | null; deathDate: string | null }[],
  events: { title: string; kind: string; eventDate: string; place: string | null }[],
) {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const rows: Array<Mark & { date: string }> = [];
  for (const event of events) {
    if (event.eventDate.startsWith(prefix)) {
      rows.push({ date: event.eventDate, title: event.place ? `${event.title} · ${event.place}` : event.title, kind: event.kind, href: "/calendar", personId: null });
    }
  }
  for (const person of people) {
    const name = fullName(person);
    if (person.birthDate && !person.deathDate && person.birthDate.slice(5, 7) === prefix.slice(5)) {
      rows.push({
        date: `${prefix}-${person.birthDate.slice(8)}`,
        title: `${name} — төрсөн өдөр`,
        kind: "birthday",
        href: `/people/${person.id}`,
        personId: person.id,
      });
    }
    if (person.deathDate && person.deathDate.slice(5, 7) === prefix.slice(5)) {
      rows.push({
        date: `${prefix}-${person.deathDate.slice(8)}`,
        title: `${name} — дурсгал`,
        kind: "memorial",
        href: `/people/${person.id}`,
        personId: person.id,
      });
    }
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}
