create table if not exists people (
  id serial primary key,
  given_name text not null,
  patronymic text,
  gender text not null default 'other' check (gender in ('male', 'female', 'other')),
  birth_date date,
  death_date date,
  birth_place text,
  residence text,
  phone text,
  email text,
  address text,
  bio text,
  father_id integer references people (id) on delete set null,
  mother_id integer references people (id) on delete set null,
  spouse_id integer references people (id) on delete set null,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists memberships (
  user_id text primary key references "user" (id) on delete cascade,
  person_id integer references people (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'member', 'admin', 'rejected')),
  note text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists stories (
  id serial primary key,
  kind text not null check (kind in ('origin', 'memory', 'notable')),
  title text not null,
  body text not null,
  era text,
  person_id integer references people (id) on delete set null,
  author_user_id text,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id serial primary key,
  kind text not null check (kind in ('news', 'announcement')),
  title text not null,
  body text not null,
  author_user_id text,
  created_at timestamptz not null default now()
);

create table if not exists events (
  id serial primary key,
  title text not null,
  kind text not null check (kind in ('reunion', 'birthday', 'memorial', 'other')),
  event_date date not null,
  place text,
  details text,
  person_id integer references people (id) on delete set null,
  author_user_id text,
  created_at timestamptz not null default now()
);

create table if not exists photos (
  id serial primary key,
  album text not null,
  caption text not null,
  year integer,
  image_path text,
  image_data text,
  author_user_id text,
  created_at timestamptz not null default now()
);

create index if not exists people_father_idx on people (father_id);
create index if not exists people_mother_idx on people (mother_id);
create index if not exists memberships_status_idx on memberships (status);

insert into people (
  id, given_name, patronymic, gender, birth_date, death_date, birth_place, residence, phone, email, address, bio
)
select
  v.id, v.given_name, nullif(v.patronymic, ''), v.gender,
  nullif(v.birth_date, '')::date, nullif(v.death_date, '')::date,
  nullif(v.birth_place, ''), nullif(v.residence, ''),
  nullif(v.phone, ''), nullif(v.email, ''), nullif(v.address, ''), v.bio
from (values
  (1, 'Дорж', '', 'male', '1842-03-12', '1910-11-02', 'Хөвсгөл', 'Хөвсгөл', '', '', '', 'Хуурч овгийн угсааг энэ хүнээс тоолдог. Хөвсгөлийн хязгаарт хуур хөгжим, айлын дууг үр хүүхдэдээ зааж үлдээсэн.'),
  (2, 'Цэвэлмаа', '', 'female', '1848-06-01', '1915-01-20', 'Архангай', 'Хөвсгөл', '', '', '', 'Доржийн гэргий. Айлын голомтыг сахиж, хүүхдүүдийн нэрийг ургийн дансанд хөтлүүлдэг байсан.'),
  (3, 'Батмөнх', 'Доржийн', 'male', '1868-04-09', '1942-08-14', 'Хөвсгөл', 'Хөвсгөл', '', '', '', 'Доржийн хүү. Мал аж ахуй эрхэлж, хуурын суурь аяыг дүү Сүрэнжавтайгаа хамт хадгалсан.'),
  (4, 'Хандмаа', '', 'female', '1872-02-17', '1948-05-03', 'Архангай', 'Хөвсгөл', '', '', '', 'Батмөнхийн гэргий.'),
  (5, 'Сүрэнжав', 'Доржийн', 'male', '1874-09-21', '1936-12-11', 'Хөвсгөл', 'Хөвсгөл', '', '', '', 'Доржийн отгон хүү. Нутгийн наадамд хуур үрдэг байжээ.'),
  (6, 'Долгор', '', 'female', '1878-07-08', '1950-03-30', 'Хөвсгөл', 'Хөвсгөл', '', '', '', 'Сүрэнжавын гэргий.'),
  (7, 'Ганбаатар', 'Батмөнхийн', 'male', '1896-01-15', '1971-06-19', 'Хөвсгөл', 'Мөрөн', '', '', '', 'Сумын захиргаанд бичээч хийж, ургийн бүртгэлийг дэвтэрт буулгаж эхэлсэн.'),
  (8, 'Оюунчимэг', '', 'female', '1901-11-02', '1980-04-22', 'Хөвсгөл', 'Мөрөн', '', '', '', 'Ганбаатарын гэргий. Оёдол, эсгийний хээг ач нартаа заажээ.'),
  (9, 'Дарьсүрэн', 'Батмөнхийн', 'female', '1902-05-28', '1968-10-09', 'Хөвсгөл', 'Мөрөн', '', '', '', 'Батмөнхийн охин. Айлын дуу их цээжилдэг байсан.'),
  (10, 'Намжил', '', 'male', '1898-03-03', '1964-02-14', 'Архангай', 'Мөрөн', '', '', '', 'Дарьсүрэнгийн нөхөр.'),
  (11, 'Дашзэвэг', 'Сүрэнжавын', 'male', '1900-08-19', '1974-09-01', 'Хөвсгөл', 'Мөрөн', '', '', '', 'Сүрэнжавын хүү. Ургийн баярыг жил бүр зохион байгуулдаг байв.'),
  (12, 'Цэрмаа', '', 'female', '1905-12-12', '1982-07-07', 'Хөвсгөл', 'Мөрөн', '', '', '', 'Дашзэвэгийн гэргий.'),
  (13, 'Лувсан', 'Сүрэнжавын', 'male', '1908-04-04', '1960-01-18', 'Хөвсгөл', 'Хөвсгөл', '', '', '', 'Сүрэнжавын отгон. Гэрлээгүй. Нутгийн овойг сахидаг хүн гэдгээрээ дурсагддаг.'),
  (14, 'Батсүх', 'Ганбаатарын', 'male', '1928-02-02', '2004-11-23', 'Мөрөн', 'Мөрөн', '', '', '', 'Хүүхэд бүрийн нэрийг тоолж сургадаг өвгөн. Нэр мартвал овог тасарна гэж захидаг байсан.'),
  (15, 'Энхтуяа', '', 'female', '1932-09-14', '2016-03-08', 'Мөрөн', 'Мөрөн', '', '', '', 'Батсүхийн гэргий. Ургийн цай, идээний ёсыг хүүхдүүддээ үлдээсэн.'),
  (16, 'Сарантуяа', 'Ганбаатарын', 'female', '1934-06-30', '', 'Мөрөн', 'Мөрөн', '99110016', 'sarantuya@example.com', '', 'Овгийн ахмад багш. Ач зээ нартаа нутгийн нэр, айлын дууг ярьж өгдөг.'),
  (17, 'Гомбосүрэн', 'Дашзэвэгийн', 'male', '1930-10-10', '2008-05-16', 'Мөрөн', 'Мөрөн', '', '', '', 'Дашзэвэгийн хүү. Хөвсгөлд малчин, сүүлд сумын зөвлөлд ажилласан.'),
  (18, 'Намхай', '', 'female', '1936-01-25', '2019-12-02', 'Мөрөн', 'Мөрөн', '', '', '', 'Гомбосүрэнгийн гэргий.'),
  (19, 'Эрдэнэбат', 'Батсүхийн', 'male', '1958-07-07', '', 'Мөрөн', 'Улаанбаатар', '99110019', 'erdenebat@example.com', 'Баянзүрх дүүрэг, 12-р хороо', 'Батсүхийн хүү. Улаанбаатарт амьдарч, ургийн баярыг зохион байгуулахад оролцдог.'),
  (20, 'Оюунаа', '', 'female', '1962-03-18', '', 'Улаанбаатар', 'Улаанбаатар', '99110020', 'oyunaa@example.com', '', 'Эрдэнэбатын гэргий. Гэр бүлийн зургийн цомгийг хадгалдаг.'),
  (21, 'Мөнхзул', 'Батсүхийн', 'female', '1964-11-05', '', 'Мөрөн', 'Дархан', '99110021', 'munkhzul@example.com', '', 'Дарханд суудаг. Ахмад эгч Сарантуяатайгаа ойр холбоотой.'),
  (22, 'Тэмүүлэн', 'Эрдэнэбатын', 'male', '1988-04-22', '', 'Улаанбаатар', 'Улаанбаатар', '99110022', 'temuulen@example.com', 'Сүхбаатар дүүрэг', 'Эрдэнэбатын хүү. Цахим санг нээх саналыг гардан гаргасан.'),
  (23, 'Солонго', '', 'female', '1990-08-09', '', 'Улаанбаатар', 'Улаанбаатар', '', '', '', 'Тэмүүлэнгийн гэргий.'),
  (24, 'Анударь', 'Эрдэнэбатын', 'female', '1992-12-01', '', 'Улаанбаатар', 'Эрдэнэт', '99110024', 'anudari@example.com', '', 'Эрдэнэтэд ажилладаг. Овгийн зургийг цуглуулж явуулдаг.'),
  (25, 'Номин-Эрдэнэ', 'Тэмүүлэнгийн', 'female', '2016-05-14', '', 'Улаанбаатар', 'Улаанбаатар', '', '', '', 'Тэмүүлэн, Солонго нарын охин. Ургийн хамгийн залуу үе.'),
  (26, 'Бат-Очир', 'Гомбосүрэнгийн', 'male', '1961-01-09', '', 'Мөрөн', 'Мөрөн', '99110026', 'batochir@example.com', 'Мөрөн, Хөвсгөл', 'Гомбосүрэнгийн хүү. Нутгаараа малчин. Ахмадын уулзалтыг Мөрөнд угтдаг.'),
  (27, 'Цэцэгмаа', '', 'female', '1965-06-21', '', 'Мөрөн', 'Мөрөн', '99110027', 'tsetsegmaa@example.com', '', 'Бат-Очирын гэргий.'),
  (28, 'Энхжин', 'Бат-Очирын', 'male', '1995-02-28', '', 'Мөрөн', 'Мөрөн', '99110028', 'enkhjin@example.com', '', 'Мөрөнд амьдардаг. Өвөг Лувсангийн овооны түүхийг аавдаасаа сонссон.')
) as v(id, given_name, patronymic, gender, birth_date, death_date, birth_place, residence, phone, email, address, bio)
where not exists (select 1 from people);

update people as p set
  father_id = v.father_id,
  mother_id = v.mother_id,
  spouse_id = v.spouse_id
from (values
  (1, null::integer, null::integer, 2),
  (2, null::integer, null::integer, 1),
  (3, 1, 2, 4),
  (4, null::integer, null::integer, 3),
  (5, 1, 2, 6),
  (6, null::integer, null::integer, 5),
  (7, 3, 4, 8),
  (8, null::integer, null::integer, 7),
  (9, 3, 4, 10),
  (10, null::integer, null::integer, 9),
  (11, 5, 6, 12),
  (12, null::integer, null::integer, 11),
  (13, 5, 6, null::integer),
  (14, 7, 8, 15),
  (15, null::integer, null::integer, 14),
  (16, 7, 8, null::integer),
  (17, 11, 12, 18),
  (18, null::integer, null::integer, 17),
  (19, 14, 15, 20),
  (20, null::integer, null::integer, 19),
  (21, 14, 15, null::integer),
  (22, 19, 20, 23),
  (23, null::integer, null::integer, 22),
  (24, 19, 20, null::integer),
  (25, 22, 23, null::integer),
  (26, 17, 18, 27),
  (27, null::integer, null::integer, 26),
  (28, 26, 27, null::integer)
) as v(id, father_id, mother_id, spouse_id)
where p.id = v.id and p.father_id is null and p.mother_id is null and p.spouse_id is null;

select setval(pg_get_serial_sequence('people', 'id'), greatest((select max(id) from people), 1));

insert into stories (id, kind, title, body, era, person_id)
select v.id, v.kind, v.title, v.body, v.era, v.person_id
from (values
  (1, 'origin', 'Хуурч овог хэрхэн үүссэн бэ', 'Хуурч овог нь хуур хөгжмийн уламжлалаараа нэрлэгдсэн айлын угсаа. XIX зууны дунд үеэс Хөвсгөлийн баруун хязгаар, Архангайн залгаа нутагт өвөлжиж, зусдаг байжээ. Өвөг Дорж хуурчнаас эхлэн ургийн модыг хөтөлдөг. Энэ сан түүх, үр сад, зураг, дурсамжийг нэг дор хадгална. Эхний мод нь жишээ архив тул баталгаажсан гишүүд нэр, холбоосыг жинхэнэ ургаараа солино.', 'XIX зуун', null::integer),
  (2, 'notable', 'Дорж хуурч', 'Дорж 1842 онд төрсөн, 1910 онд өөд болжээ. Хурим, найр, өвлийн урт үдэш хуураа татаж, айлын дууг хүүхдүүддээ цээжлүүлдэг байсан гэдэг. Хүү Батмөнх, Сүрэнжав хоёр нутгаасаа холдсон ч хуурын аяыг гэр бүлдээ үлдээжээ.', '1842–1910', 1),
  (3, 'memory', 'Батсүх өвгөний захиас', 'Батсүх өвгөн ургийн баяр бүрд хүүхдүүдийг нэг бүрчлэн нэрлэж, хэн хэнийх болохыг тоолж сургадаг байв. Тэрбээр нэр мартвал овог тасарна гэж захидаг байсан. Энэ цахим сан тэрхүү тооллогыг үргэлжлүүлэхээр бүтсэн.', '1928–2004', 14),
  (4, 'notable', 'Сарантуяа багш', 'Сарантуяа 1934 онд төрсөн, овгийн ахмад багш. Сумын сургуульд үсэг зааж, амралт бүрдээ ач зээ нартаа нутгийнхаа газрын нэр, айлын дууг ярьж өгдөг. Түүний дурсамж овгийн амьд ой санамж юм.', '1934–', 16)
) as v(id, kind, title, body, era, person_id)
where not exists (select 1 from stories);

insert into posts (id, kind, title, body, author_user_id, created_at)
select v.id, v.kind, v.title, v.body, null, v.created_at::timestamptz
from (values
  (1, 'announcement', 'Ургийн баяр — 2026.11.08', 'Улаанбаатар хотноо ургийн баяр болно. Ирэх гишүүд 11 сарын 1-ний дотор овгийн админд мэдэгдэнэ үү. Газар: Баянзүрх, хурлын танхим. Цаг: 11:00.', '2026-10-02'),
  (2, 'news', 'Овгийн цахим сан нээгдлээ', 'Хуурч овгийн түүх, ургийн мод, цомог, мэдээг нэг портал дээр хөтөлнө. Шинээр орсон хүн аль удам болохоо илгээж, админ баталгаажуулсны дараа утас, хаяг зэрэг дотоод мэдээллийг харна.', '2026-10-10'),
  (3, 'announcement', 'Батсүх өвгөний дурсгалын өдөр', 'Батсүх өвгөний дурсгалыг 10 сарын 25-нд Мөрөнд дурсъя. Ойрхон байгаа ахмадууд цуглана. Цаг, газрыг гишүүдийн хуанлиас харна уу.', '2026-10-12')
) as v(id, kind, title, body, created_at)
where not exists (select 1 from posts);

insert into events (id, title, kind, event_date, place, details, person_id)
select v.id, v.title, v.kind, v.event_date::date, v.place, v.details, v.person_id
from (values
  (1, 'Ургийн баяр', 'reunion', '2026-11-08', 'Улаанбаатар, Баянзүрх', 'Жил бүрийн уулзалт. Хүүхэд, ахмад бүгд оролцоно.', null::integer),
  (2, 'Батсүхийн дурсгал', 'memorial', '2026-10-25', 'Мөрөн', 'Ахмадууд цуглаж, дурсгалын цай барина.', 14),
  (3, 'Ахмадын цай', 'other', '2026-12-05', 'Мөрөн', 'Сарантуяа багш тэргүүтэй ахмадуудын уулзалт.', 16),
  (4, 'Цагаан сарын золголт', 'reunion', '2027-02-20', 'Улаанбаатар', 'Овгийн золголт. Цагийг ойртоход дахин зарлана.', null::integer)
) as v(id, title, kind, event_date, place, details, person_id)
where not exists (select 1 from events);

insert into photos (id, album, caption, year, image_path)
select v.id, v.album, v.caption, v.year, v.image_path
from (values
  (1, 'Хуучин нутаг', 'Хөвсгөлийн захад буусан өвөлжөө', 1920, '/media/steppe.jpg'),
  (2, 'Хөгжим ба өв', 'Овгийн хуур', 1935, '/media/khuur.jpg'),
  (3, 'Хуучин нутаг', 'Нутгийн нуурын эрэг', 1910, '/media/lake.jpg'),
  (4, 'Хөгжим ба өв', 'Эсгий хээ', 1890, '/media/felt.jpg'),
  (5, 'Хуучин нутаг', 'Овоо, үүрийн гэгээ', 1954, '/media/ovoo.jpg')
) as v(id, album, caption, year, image_path)
where not exists (select 1 from photos);

select setval(pg_get_serial_sequence('stories', 'id'), greatest((select coalesce(max(id), 1) from stories), 1));
select setval(pg_get_serial_sequence('posts', 'id'), greatest((select coalesce(max(id), 1) from posts), 1));
select setval(pg_get_serial_sequence('events', 'id'), greatest((select coalesce(max(id), 1) from events), 1));
select setval(pg_get_serial_sequence('photos', 'id'), greatest((select coalesce(max(id), 1) from photos), 1));
