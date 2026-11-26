-- Memory library (photos, video, voice, text, documents), stewardship and
-- access rules for the redesigned archive. Media files live in Vercel Blob;
-- rows here only keep their URLs.

create table if not exists memories (
  id serial primary key,
  kind text not null check (kind in ('photo', 'video', 'audio', 'text', 'document')),
  title text not null,
  body text,
  transcript text,
  happened_on date,
  happened_year integer,
  place text,
  album text,
  visibility text not null default 'family' check (visibility in ('family', 'private', 'selected')),
  ai_status text not null default 'off' check (ai_status in ('off', 'requested', 'allowed')),
  ai_requested_by text,
  prompt_id integer,
  author_user_id text,
  author_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists memory_media (
  id serial primary key,
  memory_id integer not null references memories (id) on delete cascade,
  url text not null,
  content_type text not null,
  name text,
  size_bytes bigint not null default 0,
  duration_sec integer,
  position integer not null default 0
);

create table if not exists memory_people (
  memory_id integer not null references memories (id) on delete cascade,
  person_id integer not null references people (id) on delete cascade,
  primary key (memory_id, person_id)
);

create table if not exists memory_viewers (
  memory_id integer not null references memories (id) on delete cascade,
  person_id integer not null references people (id) on delete cascade,
  primary key (memory_id, person_id)
);

create table if not exists memory_saves (
  user_id text not null references "user" (id) on delete cascade,
  memory_id integer not null references memories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, memory_id)
);

create table if not exists prompts (
  id serial primary key,
  question text not null,
  starts_on date not null default current_date
);

create table if not exists stewardship (
  id integer primary key default 1 check (id = 1),
  custodian_person_id integer references people (id) on delete set null,
  successor_person_id integer references people (id) on delete set null,
  successor_confirmed_at timestamptz,
  plan_note text,
  updated_at timestamptz not null default now()
);

create table if not exists access_rules (
  area text primary key check (area in ('memories', 'documents', 'health')),
  audience text not null check (audience in ('family', 'selected', 'owner')),
  consent text not null check (consent in ('owner_edits', 'per_item', 'separate'))
);

create index if not exists memories_created_idx on memories (created_at desc);
create index if not exists memory_media_memory_idx on memory_media (memory_id, position);
create index if not exists memory_people_person_idx on memory_people (person_id);

insert into stewardship (id) values (1) on conflict (id) do nothing;

insert into access_rules (area, audience, consent) values
  ('memories', 'family', 'owner_edits'),
  ('documents', 'selected', 'per_item'),
  ('health', 'owner', 'separate')
on conflict (area) do nothing;

insert into prompts (question, starts_on)
select 'Таны бага насны хамгийн дулаахан дурсамж юу вэ?', current_date
where not exists (select 1 from prompts);

-- Carry the old gallery and stories over so nothing is lost in the redesign.
-- Old photo/story ids are offset so each source maps to a stable memory id.
insert into memories (id, kind, title, happened_year, album, author_name, created_at)
select p.id, 'photo', p.caption, p.year, p.album, 'Овгийн архив', p.created_at
from photos p
where not exists (select 1 from memories);

insert into memory_media (memory_id, url, content_type, name)
select p.id, coalesce(p.image_path, p.image_data), 'image/jpeg', p.caption
from photos p
where coalesce(p.image_path, p.image_data) is not null
  and exists (select 1 from memories m where m.id = p.id and m.author_name = 'Овгийн архив')
  and not exists (select 1 from memory_media mm where mm.memory_id = p.id);

insert into memories (id, kind, title, body, album, author_name, created_at)
select 1000 + s.id, 'text', s.title, s.body,
  case s.kind when 'origin' then 'Овгийн түүх' when 'notable' then 'Алдартнууд' else 'Дурсамж' end,
  'Овгийн архив', s.created_at
from stories s
where not exists (select 1 from memories where id = 1000 + s.id);

insert into memory_people (memory_id, person_id)
select 1000 + s.id, s.person_id
from stories s
where s.person_id is not null
  and exists (select 1 from memories where id = 1000 + s.id)
on conflict do nothing;

select setval(pg_get_serial_sequence('memories', 'id'), greatest((select coalesce(max(id), 1) from memories), 1));
