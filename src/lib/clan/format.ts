import type { EventKind, Gender, PostKind, StoryKind } from "./types";

export function fullName(p: { givenName: string; patronymic: string | null }) {
  return p.patronymic ? `${p.patronymic} ${p.givenName}` : p.givenName;
}

export function years(birth: string | null, death: string | null) {
  const b = birth?.slice(0, 4) ?? "";
  const d = death?.slice(0, 4) ?? "";
  if (b && death) return `${b}–${d}`;
  if (b) return `${b}–`;
  if (d) return `–${d}`;
  return "";
}

export function formatMnDate(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${y}.${m}.${d}`;
}

export function norm(value: string) {
  return value.toLocaleLowerCase("mn-MN");
}

export const GENDER_LABEL: Record<Gender, string> = {
  male: "Эрэгтэй",
  female: "Эмэгтэй",
  other: "Бусад",
};

export const STORY_LABEL: Record<StoryKind, string> = {
  origin: "Гарал",
  memory: "Дурсамж",
  notable: "Алдарт хүн",
};

export const POST_LABEL: Record<PostKind, string> = {
  news: "Мэдээ",
  announcement: "Зарлал",
};

export const EVENT_LABEL: Record<EventKind, string> = {
  reunion: "Уулзалт",
  birthday: "Төрсөн өдөр",
  memorial: "Дурсгал",
  other: "Бусад",
};

export function errorText(error: unknown) {
  if (error instanceof Error && error.message) {
    if (error.message === "Unauthorized") return "Эхлээд нэвтэрнэ үү.";
    return error.message;
  }
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

export const ROLE_LABEL = {
  pending: "Хүлээгдэж буй",
  member: "Гишүүн",
  admin: "Админ",
  rejected: "Татгалзсан",
} as const;


export const CLAN_NAME = "Хуурч овог";

const MONTH_NAMES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
const WEEKDAY_NAMES = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

/** "2026 оны 10 сарын 28 · Лхагва гараг" */
export function longMnDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${y} оны ${MONTH_NAMES[m - 1]} сарын ${d} · ${WEEKDAY_NAMES[weekday]} гараг`;
}

/** Day + "11 сар" for compact date badges. */
export function dayBadge(iso: string) {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { day: String(d).padStart(2, "0"), month: `${m} сар` };
}
export const CLAN_GENITIVE = "Хуурч овгийн";
