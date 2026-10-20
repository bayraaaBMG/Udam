import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import type {
  ClanEvent,
  EventKind,
  Gender,
  JoinRequest,
  Membership,
  PersonInput,
  Photo,
  Portal,
  Post,
  PostKind,
  PrivatePerson,
  PublicPerson,
  Role,
  Story,
  StoryKind,
} from "./types";

function asObject(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Буруу хүсэлт.");
  return input as Record<string, unknown>;
}

function text(value: unknown, max: number, label: string, required = false) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (required && !raw) throw new Error(`${label} оруулна уу.`);
  if (raw.length > max) throw new Error(`${label} хэт урт байна.`);
  return raw;
}

function optDate(value: unknown) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("Огноо буруу байна.");
  return raw;
}

function optId(value: unknown) {
  if (value == null || value === "") return null;
  const id = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Холбоос буруу байна.");
  return id;
}

function genderOf(value: string): Gender {
  return value === "male" || value === "female" || value === "other" ? value : "other";
}

function roleOf(value: string): Role {
  if (value === "pending" || value === "member" || value === "admin" || value === "rejected") return value;
  return "pending";
}

function num(value: unknown) {
  return value == null ? null : Number(value);
}

type PersonRow = {
  id: number;
  given_name: string;
  patronymic: string | null;
  gender: string;
  birth_date: string | null;
  death_date: string | null;
  birth_place: string | null;
  residence: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  bio: string | null;
  father_id: number | null;
  mother_id: number | null;
  spouse_id: number | null;
};

function mapPerson(row: PersonRow): PublicPerson {
  return {
    id: Number(row.id),
    givenName: row.given_name,
    patronymic: row.patronymic,
    gender: genderOf(row.gender),
    birthDate: row.birth_date,
    deathDate: row.death_date,
    birthPlace: row.birth_place,
    residence: row.residence,
    bio: row.bio,
    fatherId: num(row.father_id),
    motherId: num(row.mother_id),
    spouseId: num(row.spouse_id),
  };
}

function mapPrivate(row: PersonRow): PrivatePerson {
  return { ...mapPerson(row), phone: row.phone ?? null, email: row.email ?? null, address: row.address ?? null };
}

const PERSON_PUBLIC =
  "id, given_name, patronymic, gender, birth_date, death_date, birth_place, residence, bio, father_id, mother_id, spouse_id";
const PERSON_FULL = `${PERSON_PUBLIC}, phone, email, address`;

async function membershipOf(sql: Sql, userId: string) {
  const rows = await sql<{ status: string; person_id: number | null; note: string | null }>`
    select status, person_id, note from memberships where user_id = ${userId} limit 1
  `;
  return rows[0] ?? null;
}

async function requireEditor(sql: Sql, userId: string) {
  const row = await membershipOf(sql, userId);
  if (!row || (row.status !== "member" && row.status !== "admin")) {
    throw new Error("Зөвхөн баталгаажсан гишүүн энэ үйлдлийг хийнэ.");
  }
  return row.status as Role;
}

async function requireAdmin(sql: Sql, userId: string) {
  const row = await membershipOf(sql, userId);
  if (!row || row.status !== "admin") throw new Error("Зөвхөн админ хийнэ.");
}

async function assertPeople(sql: Sql, ids: Array<number | null>) {
  for (const id of ids) {
    if (id == null) continue;
    const rows = await sql<{ id: number }>`select id from people where id = ${id}`;
    if (!rows.length) throw new Error("Холбоос олдсонгүй.");
  }
}

async function assertNoCycle(sql: Sql, childId: number, fatherId: number | null, motherId: number | null) {
  const seen = new Set<number>();
  let frontier = [fatherId, motherId].filter((id): id is number => id != null);
  while (frontier.length) {
    const next: number[] = [];
    for (const current of frontier) {
      if (current === childId) throw new Error("Ургийн холбоос гогцоо үүсгэж байна.");
      if (seen.has(current)) continue;
      seen.add(current);
      const rows = await sql<{ father_id: number | null; mother_id: number | null }>`
        select father_id, mother_id from people where id = ${current}
      `;
      if (rows[0]?.father_id) next.push(Number(rows[0].father_id));
      if (rows[0]?.mother_id) next.push(Number(rows[0].mother_id));
    }
    frontier = next;
    if (seen.size > 400) break;
  }
}

async function syncSpouse(sql: Sql, id: number, spouseId: number | null) {
  const prev = await sql<{ spouse_id: number | null }>`select spouse_id from people where id = ${id}`;
  const oldSpouse = num(prev[0]?.spouse_id);
  let displaced: number | null = null;
  if (spouseId != null) {
    const spouse = await sql<{ spouse_id: number | null }>`select spouse_id from people where id = ${spouseId}`;
    const current = num(spouse[0]?.spouse_id);
    if (current != null && current !== id) displaced = current;
  }
  await sql`update people set spouse_id = ${spouseId} where id = ${id}`;
  if (oldSpouse != null && oldSpouse !== spouseId) {
    await sql`update people set spouse_id = null where id = ${oldSpouse} and spouse_id = ${id}`;
  }
  if (spouseId != null) await sql`update people set spouse_id = ${id} where id = ${spouseId}`;
  if (displaced != null) {
    await sql`update people set spouse_id = null where id = ${displaced} and spouse_id = ${spouseId}`;
  }
}

function parsePerson(input: unknown): PersonInput {
  const raw = asObject(input);
  const gender = text(raw.gender, 20, "Хүйс", true);
  if (gender !== "male" && gender !== "female" && gender !== "other") throw new Error("Хүйс буруу байна.");
  const fatherId = optId(raw.fatherId);
  const motherId = optId(raw.motherId);
  const spouseId = optId(raw.spouseId);
  if (fatherId != null && fatherId === motherId) throw new Error("Эцэг, эх өөр хүн байна.");
  return {
    id: optId(raw.id),
    givenName: text(raw.givenName, 80, "Нэр", true),
    patronymic: text(raw.patronymic, 80, "Эцгийн нэр"),
    gender,
    birthDate: optDate(raw.birthDate) ?? "",
    deathDate: optDate(raw.deathDate) ?? "",
    birthPlace: text(raw.birthPlace, 120, "Төрсөн газар"),
    residence: text(raw.residence, 120, "Амьдардаг газар"),
    phone: text(raw.phone, 40, "Утас"),
    email: text(raw.email, 120, "И-мэйл"),
    address: text(raw.address, 200, "Хаяг"),
    bio: text(raw.bio, 5000, "Намтар"),
    fatherId,
    motherId,
    spouseId,
  };
}

export const getPortal = createServerFn({ method: "GET" }).handler(async (): Promise<Portal> => {
  const sql = await getSql();
  const people = await sql.query<PersonRow>(`select ${PERSON_PUBLIC} from people order by id`);
  const storyRows = await sql.query<{
    id: number;
    kind: string;
    title: string;
    body: string;
    era: string | null;
    person_id: number | null;
  }>("select id, kind, title, body, era, person_id from stories order by id");
  const postRows = await sql.query<{
    id: number;
    kind: string;
    title: string;
    body: string;
    created_at: string;
  }>(
    "select id, kind, title, body, to_char(created_at, 'YYYY-MM-DD') as created_at from posts order by created_at desc, id desc",
  );
  const eventRows = await sql.query<{
    id: number;
    title: string;
    kind: string;
    event_date: string;
    place: string | null;
    details: string | null;
    person_id: number | null;
  }>("select id, title, kind, event_date, place, details, person_id from events order by event_date, id");
  const photoRows = await sql.query<{
    id: number;
    album: string;
    caption: string;
    year: number | null;
    image_path: string | null;
    image_data: string | null;
  }>("select id, album, caption, year, image_path, image_data from photos order by year nulls last, id");

  return {
    today: new Date().toISOString().slice(0, 10),
    people: people.map(mapPerson),
    stories: storyRows.map((row) => ({
      id: Number(row.id),
      kind: (row.kind === "memory" || row.kind === "notable" ? row.kind : "origin") as StoryKind,
      title: row.title,
      body: row.body,
      era: row.era,
      personId: num(row.person_id),
    })),
    posts: postRows.map((row) => ({
      id: Number(row.id),
      kind: (row.kind === "announcement" ? "announcement" : "news") as PostKind,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
    })),
    events: eventRows.map((row) => ({
      id: Number(row.id),
      title: row.title,
      kind: (["reunion", "birthday", "memorial", "other"].includes(row.kind) ? row.kind : "other") as EventKind,
      eventDate: row.event_date,
      place: row.place,
      details: row.details,
      personId: num(row.person_id),
    })),
    photos: photoRows.map((row) => ({
      id: Number(row.id),
      album: row.album,
      caption: row.caption,
      year: row.year == null ? null : Number(row.year),
      imagePath: row.image_path,
      imageData: row.image_data,
    })),
  };
});

export const getMe = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Membership | null> => {
    const sql = await getSql();
    const rows = await sql<{ status: string; person_id: number | null; note: string | null; email: string; name: string }>`
      select m.status, m.person_id, m.note, u.email, u.name
      from memberships m
      join "user" u on u.id = m.user_id
      where m.user_id = ${context.userId}
      limit 1
    `;
    const row = rows[0];
    if (!row) return null;
    return {
      status: roleOf(row.status),
      personId: num(row.person_id),
      note: row.note,
      email: row.email,
      name: row.name,
    };
  });

export const getContacts = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<{ allowed: boolean; people: PrivatePerson[] }> => {
    const sql = await getSql();
    const role = await membershipOf(sql, context.userId);
    if (!role || (role.status !== "member" && role.status !== "admin")) return { allowed: false, people: [] };
    const rows = await sql.query<PersonRow>(`select ${PERSON_FULL} from people order by birth_date nulls last, id`);
    return { allowed: true, people: rows.map(mapPrivate) };
  });

export const getPersonForEdit = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const id = optId(input);
    if (id == null) throw new Error("Хүн олдсонгүй.");
    return id;
  })
  .handler(async ({ context, data }): Promise<PrivatePerson | null> => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    const rows = await sql.query<PersonRow>(`select ${PERSON_FULL} from people where id = $1`, [data]);
    return rows[0] ? mapPrivate(rows[0]) : null;
  });

export const requestJoin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    return { personId: optId(raw.personId), note: text(raw.note, 2000, "Тайлбар", true) };
  })
  .handler(async ({ context, data }): Promise<Membership> => {
    const sql = await getSql();
    if (data.personId != null) await assertPeople(sql, [data.personId]);
    const admins = await sql<{ n: number }>`select count(*)::int as n from memberships where status = 'admin'`;
    const nextStatus: Role = Number(admins[0]?.n ?? 0) === 0 ? "admin" : "pending";
    await sql`
      insert into memberships (user_id, person_id, status, note)
      values (${context.userId}, ${data.personId}, ${nextStatus}, ${data.note})
      on conflict (user_id) do update set
        person_id = excluded.person_id,
        note = excluded.note,
        status = case
          when memberships.status in ('member', 'admin') then memberships.status
          else excluded.status
        end,
        requested_at = now(),
        decided_at = case when excluded.status = 'admin' then now() else memberships.decided_at end
    `;
    const joined = await sql<{
      status: string;
      person_id: number | null;
      note: string | null;
      email: string;
      name: string;
    }>`
      select m.status, m.person_id, m.note, u.email, u.name
      from memberships m
      join "user" u on u.id = m.user_id
      where m.user_id = ${context.userId}
      limit 1
    `;
    const row = joined[0];
    if (!row) throw new Error("Хүсэлтийг хадгалж чадсангүй.");
    return {
      status: roleOf(row.status),
      personId: num(row.person_id),
      note: row.note,
      email: row.email,
      name: row.name,
    };
  });

export const listRequests = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<JoinRequest[]> => {
    const sql = await getSql();
    await requireAdmin(sql, context.userId);
    const rows = await sql<{
      user_id: string;
      status: string;
      person_id: number | null;
      note: string | null;
      email: string;
      name: string;
      requested_at: string;
    }>`
      select m.user_id, m.status, m.person_id, m.note, u.email, u.name,
             to_char(m.requested_at, 'YYYY-MM-DD') as requested_at
      from memberships m
      join "user" u on u.id = m.user_id
      order by m.requested_at desc
    `;
    return rows.map((row) => ({
      userId: row.user_id,
      status: roleOf(row.status),
      personId: num(row.person_id),
      note: row.note,
      email: row.email,
      name: row.name,
      requestedAt: row.requested_at,
    }));
  });

export const decideMembership = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const status = text(raw.status, 20, "Төлөв", true);
    if (status !== "member" && status !== "admin" && status !== "rejected") {
      throw new Error("Төлөв буруу байна.");
    }
    const userId = text(raw.userId, 200, "Гишүүн", true);
    return { userId, status: status as Role };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireAdmin(sql, context.userId);
    if (data.userId === context.userId && data.status !== "admin") {
      const admins = await sql<{ n: number }>`select count(*)::int as n from memberships where status = 'admin'`;
      if (Number(admins[0]?.n ?? 0) <= 1) throw new Error("Сүүлийн админыг хасах боломжгүй.");
    }
    const updated = await sql<{ user_id: string }>`
      update memberships
      set status = ${data.status}, decided_at = now()
      where user_id = ${data.userId}
      returning user_id
    `;
    if (!updated.length) throw new Error("Хүсэлт олдсонгүй.");
    return { ok: true };
  });

export const savePerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(parsePerson)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    const empty = (value: string) => (value ? value : null);
    if (data.id != null) {
      if (data.fatherId === data.id || data.motherId === data.id || data.spouseId === data.id) {
        throw new Error("Өөрийгөө холбож болохгүй.");
      }
      await assertPeople(sql, [data.id, data.fatherId, data.motherId, data.spouseId]);
      await assertNoCycle(sql, data.id, data.fatherId, data.motherId);
      await sql`
        update people set
          given_name = ${data.givenName},
          patronymic = ${empty(data.patronymic)},
          gender = ${data.gender},
          birth_date = ${empty(data.birthDate)},
          death_date = ${empty(data.deathDate)},
          birth_place = ${empty(data.birthPlace)},
          residence = ${empty(data.residence)},
          phone = ${empty(data.phone)},
          email = ${empty(data.email)},
          address = ${empty(data.address)},
          bio = ${empty(data.bio)},
          father_id = ${data.fatherId},
          mother_id = ${data.motherId}
        where id = ${data.id}
      `;
      await syncSpouse(sql, data.id, data.spouseId);
      return { id: data.id };
    }
    await assertPeople(sql, [data.fatherId, data.motherId, data.spouseId]);
    const inserted = await sql<{ id: number }>`
      insert into people (
        given_name, patronymic, gender, birth_date, death_date, birth_place, residence,
        phone, email, address, bio, father_id, mother_id, created_by
      ) values (
        ${data.givenName}, ${empty(data.patronymic)}, ${data.gender}, ${empty(data.birthDate)},
        ${empty(data.deathDate)}, ${empty(data.birthPlace)}, ${empty(data.residence)},
        ${empty(data.phone)}, ${empty(data.email)}, ${empty(data.address)}, ${empty(data.bio)},
        ${data.fatherId}, ${data.motherId}, ${context.userId}
      )
      returning id
    `;
    const id = Number(inserted[0]?.id);
    if (!id) throw new Error("Хадгалж чадсангүй.");
    await assertNoCycle(sql, id, data.fatherId, data.motherId);
    if (data.spouseId != null) await syncSpouse(sql, id, data.spouseId);
    return { id };
  });

function kindStory(value: string): StoryKind {
  if (value === "memory" || value === "notable" || value === "origin") return value;
  throw new Error("Төрөл буруу байна.");
}

export const saveStory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    return {
      title: text(raw.title, 180, "Гарчиг", true),
      body: text(raw.body, 8000, "Агуулга", true),
      kind: kindStory(text(raw.kind, 20, "Төрөл", true)),
      era: text(raw.era, 80, "Үе"),
      personId: optId(raw.personId),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    if (data.personId != null) await assertPeople(sql, [data.personId]);
    const rows = await sql<{ id: number }>`
      insert into stories (kind, title, body, era, person_id, author_user_id)
      values (${data.kind}, ${data.title}, ${data.body}, ${data.era || null}, ${data.personId}, ${context.userId})
      returning id
    `;
    return { id: Number(rows[0]?.id) };
  });

export const savePost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const kind = text(raw.kind, 20, "Төрөл", true);
    if (kind !== "news" && kind !== "announcement") throw new Error("Төрөл буруу байна.");
    return {
      title: text(raw.title, 180, "Гарчиг", true),
      body: text(raw.body, 8000, "Агуулга", true),
      kind: kind as PostKind,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    const rows = await sql<{ id: number }>`
      insert into posts (kind, title, body, author_user_id)
      values (${data.kind}, ${data.title}, ${data.body}, ${context.userId})
      returning id
    `;
    return { id: Number(rows[0]?.id) };
  });

export const saveEvent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const kind = text(raw.kind, 20, "Төрөл", true);
    if (kind !== "reunion" && kind !== "birthday" && kind !== "memorial" && kind !== "other") {
      throw new Error("Төрөл буруу байна.");
    }
    const eventDate = optDate(raw.eventDate);
    if (!eventDate) throw new Error("Огноо оруулна уу.");
    return {
      title: text(raw.title, 180, "Гарчиг", true),
      kind: kind as EventKind,
      eventDate,
      place: text(raw.place, 160, "Газар"),
      details: text(raw.details, 4000, "Дэлгэрэнгүй"),
      personId: optId(raw.personId),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    if (data.personId != null) await assertPeople(sql, [data.personId]);
    const rows = await sql<{ id: number }>`
      insert into events (title, kind, event_date, place, details, person_id, author_user_id)
      values (
        ${data.title}, ${data.kind}, ${data.eventDate}, ${data.place || null},
        ${data.details || null}, ${data.personId}, ${context.userId}
      )
      returning id
    `;
    return { id: Number(rows[0]?.id) };
  });

export const savePhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const imageData = text(raw.imageData, 1_800_000, "Зураг", true);
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(imageData)) throw new Error("Зураг JPG, PNG эсвэл WEBP байна.");
    const yearRaw = text(raw.year, 4, "Он");
    if (yearRaw && !/^\d{4}$/.test(yearRaw)) throw new Error("Он буруу байна.");
    return {
      album: text(raw.album, 80, "Цомог", true),
      caption: text(raw.caption, 240, "Тайлбар", true),
      year: yearRaw ? Number(yearRaw) : null,
      imageData,
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireEditor(sql, context.userId);
    const rows = await sql<{ id: number }>`
      insert into photos (album, caption, year, image_data, author_user_id)
      values (${data.album}, ${data.caption}, ${data.year}, ${data.imageData}, ${context.userId})
      returning id
    `;
    return { id: Number(rows[0]?.id) };
  });

export const removeEntry = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const table = text(raw.table, 20, "Хэсэг", true);
    if (table !== "people" && table !== "stories" && table !== "posts" && table !== "events" && table !== "photos") {
      throw new Error("Хэсэг буруу байна.");
    }
    const id = optId(raw.id);
    if (id == null) throw new Error("Дугаар буруу байна.");
    return { table, id };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await requireAdmin(sql, context.userId);
    if (data.table === "people") await sql`delete from people where id = ${data.id}`;
    if (data.table === "stories") await sql`delete from stories where id = ${data.id}`;
    if (data.table === "posts") await sql`delete from posts where id = ${data.id}`;
    if (data.table === "events") await sql`delete from events where id = ${data.id}`;
    if (data.table === "photos") await sql`delete from photos where id = ${data.id}`;
    return { ok: true };
  });

export const exportArchive = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await requireAdmin(sql, context.userId);
    const people = await sql.query<PersonRow>(`select ${PERSON_FULL} from people order by id`);
    const stories = await sql.query<{
      id: number;
      kind: string;
      title: string;
      body: string;
      era: string | null;
      person_id: number | null;
    }>("select id, kind, title, body, era, person_id from stories order by id");
    const posts = await sql.query<{
      id: number;
      kind: string;
      title: string;
      body: string;
      created_at: string;
    }>("select id, kind, title, body, to_char(created_at, 'YYYY-MM-DD') as created_at from posts order by id");
    const events = await sql.query<{
      id: number;
      title: string;
      kind: string;
      event_date: string;
      place: string | null;
      details: string | null;
      person_id: number | null;
    }>("select id, title, kind, event_date, place, details, person_id from events order by id");
    const photos = await sql.query<{
      id: number;
      album: string;
      caption: string;
      year: number | null;
      image_path: string | null;
      image_data: string | null;
    }>("select id, album, caption, year, image_path, image_data from photos order by id");
    return {
      exportedAt: new Date().toISOString(),
      people: people.map(mapPrivate),
      stories,
      posts,
      events,
      photos,
    };
  });
