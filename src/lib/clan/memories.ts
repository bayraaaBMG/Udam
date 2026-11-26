import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import { fullName } from "./format";
import type {
  AccessArea,
  AccessRule,
  AiStatus,
  Audience,
  Consent,
  Governance,
  Library,
  MemoryDetail,
  MemoryInput,
  MemoryKind,
  MemoryMedia,
  MemorySummary,
  Role,
  Visibility,
} from "./types";

const KINDS: MemoryKind[] = ["photo", "video", "audio", "text", "document"];
const VISIBILITIES: Visibility[] = ["family", "private", "selected"];
const AUDIENCES: Audience[] = ["family", "selected", "owner"];
const CONSENTS: Consent[] = ["owner_edits", "per_item", "separate"];
const AREAS: AccessArea[] = ["memories", "documents", "health"];
const BLOB_HOST = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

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

function id(value: unknown, label = "Дугаар") {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${label} буруу байна.`);
  return n;
}

function optId(value: unknown) {
  return value == null || value === "" ? null : id(value);
}

function idList(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => id(item)))].slice(0, 200);
}

function oneOf<T extends string>(value: unknown, options: T[], label: string): T {
  if (typeof value === "string" && (options as string[]).includes(value)) return value as T;
  throw new Error(`${label} буруу байна.`);
}

type Viewer = { userId: string; status: string; personId: number | null; name: string };

async function viewerOf(sql: Sql, userId: string): Promise<Viewer | null> {
  const rows = await sql<{ status: string; person_id: number | null; name: string | null; given_name: string | null; patronymic: string | null }>`
    select m.status, m.person_id, u.name, p.given_name, p.patronymic
    from memberships m
    join "user" u on u.id = m.user_id
    left join people p on p.id = m.person_id
    where m.user_id = ${userId}
    limit 1
  `;
  const row = rows[0];
  if (!row || (row.status !== "member" && row.status !== "admin")) return null;
  const name = row.given_name ? fullName({ givenName: row.given_name, patronymic: row.patronymic }) : (row.name ?? "Гишүүн");
  return { userId, status: row.status, personId: row.person_id == null ? null : Number(row.person_id), name };
}

async function requireViewer(sql: Sql, userId: string) {
  const viewer = await viewerOf(sql, userId);
  if (!viewer) throw new Error("Зөвхөн баталгаажсан гишүүн дурсамж үзнэ.");
  return viewer;
}

/** SQL predicate (alias `m`) for memories the viewer may see: $1 = user id, $2 = linked person id. */
const VISIBLE = `(
  m.visibility = 'family'
  or m.author_user_id = $1
  or (m.visibility = 'selected' and exists (
    select 1 from memory_viewers v where v.memory_id = m.id and v.person_id = $2
  ))
)`;

type MemoryRow = {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  transcript: string | null;
  happened_on: string | null;
  happened_year: number | null;
  place: string | null;
  album: string | null;
  visibility: string;
  ai_status: string;
  ai_requested_by: string | null;
  prompt_id: number | null;
  author_user_id: string | null;
  author_name: string | null;
  created_at: string;
  saved: boolean;
};

type MediaRow = {
  memory_id: number;
  url: string;
  content_type: string;
  name: string | null;
  size_bytes: number;
  duration_sec: number | null;
};

const MEMORY_COLUMNS = `m.id, m.kind, m.title, m.body, m.transcript, m.happened_on, m.happened_year, m.place, m.album,
  m.visibility, m.ai_status, m.ai_requested_by, m.prompt_id, m.author_user_id, m.author_name,
  to_char(m.created_at, 'YYYY-MM-DD') as created_at,
  exists (select 1 from memory_saves s where s.memory_id = m.id and s.user_id = $1) as saved`;

function mapMedia(row: MediaRow): MemoryMedia {
  return {
    url: row.url,
    contentType: row.content_type,
    name: row.name,
    sizeBytes: Number(row.size_bytes ?? 0),
    durationSec: row.duration_sec == null ? null : Number(row.duration_sec),
  };
}

function excerptOf(row: MemoryRow) {
  const source = row.body?.trim() || row.transcript?.trim() || "";
  if (!source) return null;
  return source.length > 220 ? `${source.slice(0, 220).trimEnd()}…` : source;
}

function mapSummary(row: MemoryRow, viewer: Viewer, media: MemoryMedia[], peopleIds: number[]): MemorySummary {
  return {
    id: Number(row.id),
    kind: KINDS.includes(row.kind as MemoryKind) ? (row.kind as MemoryKind) : "text",
    title: row.title,
    excerpt: excerptOf(row),
    happenedOn: row.happened_on,
    happenedYear: row.happened_year == null ? (row.happened_on ? Number(row.happened_on.slice(0, 4)) : null) : Number(row.happened_year),
    place: row.place,
    album: row.album,
    visibility: VISIBILITIES.includes(row.visibility as Visibility) ? (row.visibility as Visibility) : "family",
    authorName: row.author_name,
    mine: row.author_user_id === viewer.userId,
    saved: Boolean(row.saved),
    createdAt: row.created_at,
    peopleIds,
    cover: media.find((item) => item.contentType.startsWith("image/")) ?? null,
    media,
    promptId: row.prompt_id == null ? null : Number(row.prompt_id),
  };
}

async function loadRelations(sql: Sql, ids: number[]) {
  const media = new Map<number, MemoryMedia[]>();
  const people = new Map<number, number[]>();
  if (!ids.length) return { media, people };
  const mediaRows = await sql.query<MediaRow>(
    "select memory_id, url, content_type, name, size_bytes, duration_sec from memory_media where memory_id = any($1::int[]) order by memory_id, position, id",
    [ids],
  );
  for (const row of mediaRows) {
    const key = Number(row.memory_id);
    media.set(key, [...(media.get(key) ?? []), mapMedia(row)]);
  }
  const peopleRows = await sql.query<{ memory_id: number; person_id: number }>(
    "select memory_id, person_id from memory_people where memory_id = any($1::int[])",
    [ids],
  );
  for (const row of peopleRows) {
    const key = Number(row.memory_id);
    people.set(key, [...(people.get(key) ?? []), Number(row.person_id)]);
  }
  return { media, people };
}

export const getLibrary = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Library> => {
    const sql = await getSql();
    const viewer = await viewerOf(sql, context.userId);
    if (!viewer) return { allowed: false, memories: [], prompt: null, storageBytes: 0, uploadsEnabled: blobConfigured() };
    const rows = await sql.query<MemoryRow>(
      `select ${MEMORY_COLUMNS} from memories m where ${VISIBLE} order by m.created_at desc, m.id desc`,
      [viewer.userId, viewer.personId],
    );
    const { media, people } = await loadRelations(sql, rows.map((row) => Number(row.id)));
    const memories = rows.map((row) =>
      mapSummary(row, viewer, media.get(Number(row.id)) ?? [], people.get(Number(row.id)) ?? []),
    );

    const promptRows = await sql<{ id: number; question: string }>`
      select id, question from prompts where starts_on <= current_date order by starts_on desc, id desc limit 1
    `;
    let prompt: Library["prompt"] = null;
    if (promptRows[0]) {
      const pid = Number(promptRows[0].id);
      const answers = memories.filter((memory) => memory.promptId === pid);
      prompt = {
        id: pid,
        question: promptRows[0].question,
        answers: answers.length,
        answerPeopleIds: [...new Set(answers.flatMap((memory) => memory.peopleIds))].slice(0, 4),
      };
    }
    const usage = await sql<{ total: number | null }>`select coalesce(sum(size_bytes), 0) as total from memory_media`;
    return {
      allowed: true,
      memories,
      prompt,
      storageBytes: Number(usage[0]?.total ?? 0),
      uploadsEnabled: blobConfigured(),
    };
  });

export const getMemory = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => id(input))
  .handler(async ({ context, data }): Promise<MemoryDetail | null> => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    const rows = await sql.query<MemoryRow>(
      `select ${MEMORY_COLUMNS} from memories m where m.id = $3 and ${VISIBLE}`,
      [viewer.userId, viewer.personId, data],
    );
    const row = rows[0];
    if (!row) return null;
    const { media, people } = await loadRelations(sql, [data]);
    const viewers = await sql<{ person_id: number }>`select person_id from memory_viewers where memory_id = ${data}`;
    let requester: string | null = null;
    if (row.ai_requested_by) {
      const who = await viewerOf(sql, row.ai_requested_by);
      requester = who?.name ?? null;
    }
    return {
      ...mapSummary(row, viewer, media.get(data) ?? [], people.get(data) ?? []),
      body: row.body,
      transcript: row.transcript,
      aiStatus: (["off", "requested", "allowed"].includes(row.ai_status) ? row.ai_status : "off") as AiStatus,
      aiRequestedByName: requester,
      aiRequestedByMe: row.ai_requested_by === viewer.userId,
      viewerIds: viewers.map((item) => Number(item.person_id)),
      canEdit: row.author_user_id === viewer.userId || viewer.status === "admin",
    };
  });

function parseMedia(value: unknown): MemoryMedia[] {
  if (!Array.isArray(value)) return [];
  if (value.length > 30) throw new Error("Нэг дурсамжид 30 хүртэл файл.");
  return value.map((item) => {
    const raw = asObject(item);
    const url = text(raw.url, 2_000_000, "Файл", true);
    const isBlob = BLOB_HOST.test(url);
    const isInlineImage = /^data:image\/(jpeg|png|webp);base64,/.test(url) && url.length <= 1_800_000;
    const isBundled = /^\/media\/[\w.-]+$/.test(url);
    if (!isBlob && !isInlineImage && !isBundled) throw new Error("Файлын хаяг буруу байна.");
    const contentType = text(raw.contentType, 120, "Файлын төрөл", true);
    if (!/^(image|video|audio)\/[\w.+-]+$|^application\/pdf$/.test(contentType)) throw new Error("Файлын төрөл дэмжигдэхгүй.");
    const size = Number(raw.sizeBytes ?? 0);
    const duration = raw.durationSec == null ? null : Math.round(Number(raw.durationSec));
    return {
      url,
      contentType,
      name: text(raw.name, 200, "Файлын нэр") || null,
      sizeBytes: Number.isFinite(size) && size > 0 ? Math.round(size) : 0,
      durationSec: duration != null && Number.isFinite(duration) && duration > 0 ? duration : null,
    };
  });
}

function parseMemory(input: unknown): MemoryInput {
  const raw = asObject(input);
  const happenedOn = text(raw.happenedOn, 10, "Огноо");
  if (happenedOn && !/^\d{4}-\d{2}-\d{2}$/.test(happenedOn)) throw new Error("Огноо буруу байна.");
  return {
    id: optId(raw.id),
    kind: oneOf(raw.kind, KINDS, "Төрөл"),
    title: text(raw.title, 160, "Дурсамжийн нэр", true),
    body: text(raw.body, 20_000, "Түүх"),
    transcript: text(raw.transcript, 50_000, "Яриа"),
    happenedOn,
    place: text(raw.place, 120, "Газар"),
    album: text(raw.album, 80, "Цомог"),
    visibility: oneOf(raw.visibility, VISIBILITIES, "Харах хүрээ"),
    aiAllowed: raw.aiAllowed === true,
    peopleIds: idList(raw.peopleIds),
    viewerIds: idList(raw.viewerIds),
    promptId: optId(raw.promptId),
    media: parseMedia(raw.media),
  };
}

async function deleteBlobs(urls: string[]) {
  const targets = urls.filter((url) => BLOB_HOST.test(url));
  if (!targets.length || !blobConfigured()) return;
  try {
    const { del } = await import("@vercel/blob");
    await del(targets);
  } catch (err) {
    console.error("[blob] delete failed", err);
  }
}

export const saveMemory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(parseMemory)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    if (data.kind !== "text" && !data.media.length) throw new Error("Дор хаяж нэг файл нэмнэ үү.");
    if (data.visibility === "selected" && !data.viewerIds.length) throw new Error("Харах гишүүдээ сонгоно уу.");
    for (const pid of [...data.peopleIds, ...data.viewerIds]) {
      const found = await sql<{ id: number }>`select id from people where id = ${pid}`;
      if (!found.length) throw new Error("Сонгосон хүн олдсонгүй.");
    }
    const aiStatus = data.aiAllowed ? "allowed" : "off";
    const happenedYear = data.happenedOn ? Number(data.happenedOn.slice(0, 4)) : null;

    let memoryId: number;
    let removed: string[] = [];
    if (data.id != null) {
      const rows = await sql<{ author_user_id: string | null; ai_status: string }>`
        select author_user_id, ai_status from memories where id = ${data.id}
      `;
      const current = rows[0];
      if (!current) throw new Error("Дурсамж олдсонгүй.");
      if (current.author_user_id !== viewer.userId && viewer.status !== "admin") {
        throw new Error("Зөвхөн эзэмшигч засна.");
      }
      // Only the author decides AI consent; an admin edit keeps it as it was.
      const nextAi = current.author_user_id === viewer.userId ? aiStatus : current.ai_status;
      await sql`
        update memories set
          kind = ${data.kind}, title = ${data.title}, body = ${data.body || null},
          transcript = ${data.transcript || null}, happened_on = ${data.happenedOn || null},
          happened_year = ${happenedYear}, place = ${data.place || null}, album = ${data.album || null},
          visibility = ${data.visibility}, ai_status = ${nextAi},
          ai_requested_by = case when ${nextAi} = 'requested' then ai_requested_by else null end,
          updated_at = now()
        where id = ${data.id}
      `;
      memoryId = data.id;
      const before = await sql<{ url: string }>`select url from memory_media where memory_id = ${memoryId}`;
      const keep = new Set(data.media.map((item) => item.url));
      removed = before.map((row) => row.url).filter((url) => !keep.has(url));
      await sql`delete from memory_media where memory_id = ${memoryId}`;
      await sql`delete from memory_people where memory_id = ${memoryId}`;
      await sql`delete from memory_viewers where memory_id = ${memoryId}`;
    } else {
      const rows = await sql<{ id: number }>`
        insert into memories (
          kind, title, body, transcript, happened_on, happened_year, place, album,
          visibility, ai_status, prompt_id, author_user_id, author_name
        ) values (
          ${data.kind}, ${data.title}, ${data.body || null}, ${data.transcript || null},
          ${data.happenedOn || null}, ${happenedYear}, ${data.place || null}, ${data.album || null},
          ${data.visibility}, ${aiStatus}, ${data.promptId}, ${viewer.userId}, ${viewer.name}
        )
        returning id
      `;
      memoryId = Number(rows[0]?.id);
    }

    for (const [position, item] of data.media.entries()) {
      await sql`
        insert into memory_media (memory_id, url, content_type, name, size_bytes, duration_sec, position)
        values (${memoryId}, ${item.url}, ${item.contentType}, ${item.name}, ${item.sizeBytes}, ${item.durationSec}, ${position})
      `;
    }
    for (const pid of data.peopleIds) {
      await sql`insert into memory_people (memory_id, person_id) values (${memoryId}, ${pid}) on conflict do nothing`;
    }
    if (data.visibility === "selected") {
      for (const pid of data.viewerIds) {
        await sql`insert into memory_viewers (memory_id, person_id) values (${memoryId}, ${pid}) on conflict do nothing`;
      }
    }
    await deleteBlobs(removed);
    return { id: memoryId };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => id(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    const rows = await sql<{ author_user_id: string | null }>`select author_user_id from memories where id = ${data}`;
    if (!rows[0]) throw new Error("Дурсамж олдсонгүй.");
    if (rows[0].author_user_id !== viewer.userId && viewer.status !== "admin") throw new Error("Зөвхөн эзэмшигч устгана.");
    const media = await sql<{ url: string }>`select url from memory_media where memory_id = ${data}`;
    await sql`delete from memories where id = ${data}`;
    await deleteBlobs(media.map((row) => row.url));
    return { ok: true };
  });

export const toggleSaved = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => id(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    const visible = await sql.query<{ id: number }>(`select m.id from memories m where m.id = $3 and ${VISIBLE}`, [
      viewer.userId,
      viewer.personId,
      data,
    ]);
    if (!visible.length) throw new Error("Дурсамж олдсонгүй.");
    const removed = await sql<{ memory_id: number }>`
      delete from memory_saves where user_id = ${viewer.userId} and memory_id = ${data} returning memory_id
    `;
    if (removed.length) return { saved: false };
    await sql`insert into memory_saves (user_id, memory_id) values (${viewer.userId}, ${data})`;
    return { saved: true };
  });

/** Author allows/turns off AI help; any other viewer can only ask the author. */
export const setAiConsent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    return { id: id(raw.id), action: oneOf(raw.action, ["allow", "off", "request"], "Үйлдэл") };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    const rows = await sql.query<{ author_user_id: string | null; ai_status: string }>(
      `select m.author_user_id, m.ai_status from memories m where m.id = $3 and ${VISIBLE}`,
      [viewer.userId, viewer.personId, data.id],
    );
    const row = rows[0];
    if (!row) throw new Error("Дурсамж олдсонгүй.");
    const owner = row.author_user_id === viewer.userId;
    if (data.action === "request") {
      if (owner) throw new Error("Өөрийн дурсамжид шууд зөвшөөрнө үү.");
      if (row.ai_status === "allowed") return { status: "allowed" as AiStatus };
      await sql`update memories set ai_status = 'requested', ai_requested_by = ${viewer.userId} where id = ${data.id}`;
      return { status: "requested" as AiStatus };
    }
    if (!owner) throw new Error("Зөвхөн эзэмшигч AI туслахыг зөвшөөрнө.");
    const next: AiStatus = data.action === "allow" ? "allowed" : "off";
    await sql`update memories set ai_status = ${next}, ai_requested_by = null where id = ${data.id}`;
    return { status: next };
  });

export const getGovernance = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<Governance | null> => {
    const sql = await getSql();
    const viewer = await viewerOf(sql, context.userId);
    if (!viewer) return null;
    const rows = await sql<{
      custodian_person_id: number | null;
      successor_person_id: number | null;
      successor_confirmed_at: string | null;
      plan_note: string | null;
      updated_at: string;
    }>`
      select custodian_person_id, successor_person_id,
        to_char(successor_confirmed_at, 'YYYY-MM-DD') as successor_confirmed_at,
        plan_note, to_char(updated_at, 'YYYY-MM-DD') as updated_at
      from stewardship where id = 1
    `;
    const rules = await sql<{ area: string; audience: string; consent: string }>`
      select area, audience, consent from access_rules
    `;
    const members = await sql<{ person_id: number | null; status: string }>`
      select person_id, status from memberships where status in ('member', 'admin')
    `;
    const row = rows[0];
    return {
      stewardship: {
        custodianId: row?.custodian_person_id == null ? null : Number(row.custodian_person_id),
        successorId: row?.successor_person_id == null ? null : Number(row.successor_person_id),
        successorConfirmedAt: row?.successor_confirmed_at ?? null,
        planNote: row?.plan_note ?? null,
        updatedAt: row?.updated_at ?? "",
      },
      rules: AREAS.map((area) => {
        const found = rules.find((rule) => rule.area === area);
        return {
          area,
          audience: (found?.audience ?? "family") as Audience,
          consent: (found?.consent ?? "owner_edits") as Consent,
        } satisfies AccessRule;
      }),
      memberCount: members.length,
      linked: members
        .filter((m) => m.person_id != null)
        .map((m) => ({ personId: Number(m.person_id), status: (m.status === "admin" ? "admin" : "member") as Role })),
    };
  });

export const saveStewardship = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    const custodianId = optId(raw.custodianId);
    const successorId = optId(raw.successorId);
    if (custodianId != null && custodianId === successorId) throw new Error("Залгамжлагч өөр хүн байна.");
    return { custodianId, successorId, planNote: text(raw.planNote, 2000, "Төлөвлөгөө") };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    if (viewer.status !== "admin") throw new Error("Зөвхөн админ залгамжлалыг өөрчилнө.");
    const prev = await sql<{ successor_person_id: number | null }>`select successor_person_id from stewardship where id = 1`;
    const successorChanged = num(prev[0]?.successor_person_id) !== data.successorId;
    await sql`
      insert into stewardship (id, custodian_person_id, successor_person_id, plan_note, updated_at)
      values (1, ${data.custodianId}, ${data.successorId}, ${data.planNote || null}, now())
      on conflict (id) do update set
        custodian_person_id = excluded.custodian_person_id,
        successor_person_id = excluded.successor_person_id,
        plan_note = excluded.plan_note,
        successor_confirmed_at = case when ${successorChanged} then null else stewardship.successor_confirmed_at end,
        updated_at = now()
    `;
    return { ok: true };
  });

/** The named successor (their linked member account) confirms the handover plan. */
export const confirmSuccession = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    const rows = await sql<{ successor_person_id: number | null }>`select successor_person_id from stewardship where id = 1`;
    const successor = num(rows[0]?.successor_person_id);
    if (successor == null || successor !== viewer.personId) throw new Error("Зөвхөн нэр дэвшсэн залгамжлагч батална.");
    await sql`update stewardship set successor_confirmed_at = now(), updated_at = now() where id = 1`;
    return { ok: true };
  });

export const saveAccessRule = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const raw = asObject(input);
    return {
      area: oneOf(raw.area, AREAS, "Агуулга"),
      audience: oneOf(raw.audience, AUDIENCES, "Хандах эрх"),
      consent: oneOf(raw.consent, CONSENTS, "Зөвшөөрөл"),
    };
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const viewer = await requireViewer(sql, context.userId);
    if (viewer.status !== "admin") throw new Error("Зөвхөн админ эрх тохируулна.");
    await sql`
      insert into access_rules (area, audience, consent) values (${data.area}, ${data.audience}, ${data.consent})
      on conflict (area) do update set audience = excluded.audience, consent = excluded.consent
    `;
    return { ok: true };
  });

function num(value: unknown) {
  return value == null ? null : Number(value);
}
