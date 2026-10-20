import { fullName } from "./format";
import type { ClanEvent, PublicPerson } from "./types";

export const MONTHS = [
  "Нэгдүгээр сар",
  "Хоёрдугаар сар",
  "Гуравдугаар сар",
  "Дөрөвдүгээр сар",
  "Тавдугаар сар",
  "Зургаадугаар сар",
  "Долдугаар сар",
  "Наймдугаар сар",
  "Есдүгээр сар",
  "Аравдугаар сар",
  "Арван нэгдүгээр сар",
  "Арван хоёрдугаар сар",
];

export const WEEKDAYS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

export type AgendaItem = {
  date: string;
  title: string;
  kind: string;
  href: string;
  detail: string | null;
};

export function monthMatrix(year: number, monthIndex: number) {
  const startPad = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: (number | null)[] = Array.from({ length: startPad }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function nextAnnual(today: string, monthDay: string) {
  const year = Number(today.slice(0, 4));
  let date = `${year}-${monthDay}`;
  if (date < today) date = `${year + 1}-${monthDay}`;
  return date;
}

export function upcomingMarks(today: string, people: PublicPerson[], events: ClanEvent[]) {
  const items: AgendaItem[] = [];
  for (const event of events) {
    if (event.eventDate >= today) {
      items.push({
        date: event.eventDate,
        title: event.title,
        kind: event.kind,
        href: "/calendar",
        detail: event.place,
      });
    }
  }
  for (const person of people) {
    const name = fullName(person);
    if (person.birthDate && !person.deathDate) {
      items.push({
        date: nextAnnual(today, person.birthDate.slice(5)),
        title: `${name} — төрсөн өдөр`,
        kind: "birthday",
        href: `/people/${person.id}`,
        detail: person.residence,
      });
    }
    if (person.deathDate) {
      items.push({
        date: nextAnnual(today, person.deathDate.slice(5)),
        title: `${name} — дурсгал`,
        kind: "memorial",
        href: `/people/${person.id}`,
        detail: null,
      });
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "mn"));
  return items;
}

export function generationCount(people: PublicPerson[]) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const memo = new Map<number, number>();
  const visiting = new Set<number>();
  function gen(id: number): number {
    const cached = memo.get(id);
    if (cached != null) return cached;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const person = byId.get(id);
    if (!person) return 0;
    const parents = [person.fatherId, person.motherId].filter(
      (value): value is number => value != null && byId.has(value),
    );
    let value = 0;
    if (parents.length) value = 1 + Math.max(...parents.map(gen));
    else if (person.spouseId && byId.has(person.spouseId)) value = gen(person.spouseId);
    visiting.delete(id);
    memo.set(id, value);
    return value;
  }
  let max = 0;
  for (const person of people) max = Math.max(max, gen(person.id));
  return { map: memo, count: people.length ? max + 1 : 0 };
}
