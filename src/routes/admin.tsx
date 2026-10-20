import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useClan } from "@/components/shell";
import { PersonForm } from "@/components/person-form";
import { Alert, Field, Note, PageHeader } from "@/components/ui";
import {
  decideMembership,
  exportArchive,
  getPersonForEdit,
  getPortal,
  listRequests,
  removeEntry,
  saveEvent,
  savePhoto,
  savePost,
  saveStory,
} from "@/lib/clan/api";
import { fileToJpeg } from "@/lib/clan/image";
import { errorText, fullName, ROLE_LABEL } from "@/lib/clan/format";
import type { JoinRequest, PrivatePerson } from "@/lib/clan/types";

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>) => ({
    person: typeof search.person === "string" ? search.person : "",
  }),
  loader: () => getPortal(),
  component: AdminPage,
});

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="skeleton h-40 rounded-xl" />;
  if (!user) return <RedirectToSignIn />;
  return <AdminBody />;
}

function AdminBody() {
  const portal = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const { membership, ready, refresh } = useClan();
  const [editId, setEditId] = useState<number | null>(search.person ? Number(search.person) : null);
  const [initial, setInitial] = useState<PrivatePerson | null>(null);
  const [loadingPerson, setLoadingPerson] = useState(false);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const editor = membership?.status === "member" || membership?.status === "admin";
  const admin = membership?.status === "admin";

  useEffect(() => {
    if (!editId || !editor) {
      setInitial(null);
      setLoadingPerson(false);
      return;
    }
    let cancel = false;
    setLoadingPerson(true);
    getPersonForEdit({ data: editId })
      .then((person) => {
        if (!cancel) setInitial(person);
      })
      .catch((err) => {
        if (!cancel) setError(errorText(err));
      })
      .finally(() => {
        if (!cancel) setLoadingPerson(false);
      });
    return () => {
      cancel = true;
    };
  }, [editId, editor]);

  useEffect(() => {
    if (!admin) return;
    listRequests()
      .then(setRequests)
      .catch((err) => setError(errorText(err)));
  }, [admin]);

  async function changed(text: string) {
    setMessage(text);
    setError(null);
    await router.invalidate();
    if (admin) {
      const rows = await listRequests().catch(() => requests);
      setRequests(rows);
    }
  }

  async function remove(table: "people" | "stories" | "posts" | "events" | "photos", id: number, label: string) {
    if (!confirm(`${label} устгах уу?`)) return;
    try {
      await removeEntry({ data: { table, id } });
      if (table === "people" && editId === id) setEditId(null);
      await changed("Устгалаа.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  if (!ready) return <div className="skeleton h-40 rounded-xl" />;
  if (!editor) {
    return (
      <div className="grid max-w-2xl gap-4">
        <PageHeader title="Удирдлага" lede="Баталгаажсан гишүүн хүн, түүх, мэдээ, зураг нэмнэ. Админ хүсэлтийг батална." />
        <Link to="/join" className="btn btn-primary w-fit">
          Хүсэлт илгээх
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10">
      <PageHeader
        kicker={admin ? "Админ" : "Гишүүн"}
        title={admin ? "Овгийн удирдлага" : "Мэдээлэл нэмэх"}
        lede="Хүн, холбоос, түүх, зарлал, хуанли, зураг. Утас, хаяг нийтэд харагдахгүй."
      />
      <Note>Эхлэлийн мод жишээ. Жинхэнэ ургаараа засаарай. Админ архивыг JSON-оор татаж нөөцөлнө.</Note>
      {error ? <Alert>{error}</Alert> : null}
      {message ? <p>{message}</p> : null}
      <nav className="flex flex-wrap gap-3 text-accent">
        {admin ? <a href="#requests">Хүсэлт</a> : null}
        <a href="#people">Хүн</a>
        <a href="#stories">Түүх</a>
        <a href="#posts">Мэдээ</a>
        <a href="#events">Хуанли</a>
        <a href="#photos">Зураг</a>
      </nav>

      {admin ? (
        <section id="requests" className="grid gap-4">
          <h2 className="font-display text-3xl">Гишүүнчлэл</h2>
          <ul className="divide-y divide-line border-y border-line">
            {requests.map((row) => (
              <li key={row.userId} className="grid gap-2 py-4">
                <p className="text-lg">{row.name}</p>
                <p className="text-muted">{row.email}</p>
                <p>{ROLE_LABEL[row.status]}{row.note ? ` · ${row.note}` : ""}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary" onClick={() => decide(row.userId, "member")}>Гишүүн</button>
                  <button type="button" className="btn btn-secondary" onClick={() => decide(row.userId, "admin")}>Админ</button>
                  <button type="button" className="btn btn-danger" onClick={() => decide(row.userId, "rejected")}>Татгалзах</button>
                </div>
              </li>
            ))}
          </ul>
          {admin ? (
            <button
              type="button"
              className="btn btn-secondary w-fit"
              onClick={async () => {
                try {
                  const data = await exportArchive();
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const anchor = document.createElement("a");
                  anchor.href = url;
                  anchor.download = "huurch-archive.json";
                  anchor.click();
                  URL.revokeObjectURL(url);
                } catch (err) {
                  setError(errorText(err));
                }
              }}
            >
              Архив татах
            </button>
          ) : null}
        </section>
      ) : null}

      <section id="people" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-3xl">{editId ? "Хүн засах" : "Хүн нэмэх"}</h2>
          {editId ? (
            <button type="button" className="btn btn-ghost" onClick={() => setEditId(null)}>
              Шинэ хүн
            </button>
          ) : null}
        </div>
        {loadingPerson ? <div className="skeleton h-40 rounded-xl" /> : null}
        {!loadingPerson ? (
          <PersonForm
            key={initial?.id ?? "new"}
            people={portal.people}
            initial={initial}
            onSaved={async (id) => {
              setEditId(id);
              refresh();
              await changed("Хүний бүртгэл хадгалагдлаа.");
            }}
          />
        ) : null}
        <ul className="divide-y divide-line border-y border-line">
          {portal.people.map((person) => (
            <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <button type="button" className="text-left text-lg" onClick={() => setEditId(person.id)}>
                {fullName(person)}
              </button>
              {admin ? (
                <button type="button" className="btn btn-danger" onClick={() => remove("people", person.id, fullName(person))}>
                  Устгах
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <StoryForm onSaved={() => changed("Түүх нэмэгдлээ.")} />
      <PostForm onSaved={() => changed("Мэдээ нэмэгдлээ.")} />
      <EventForm people={portal.people} onSaved={() => changed("Үйл явдал нэмэгдлээ.")} />
      <PhotoForm onSaved={() => changed("Зураг нэмэгдлээ.")} />

      <EntryList title="Түүх" rows={portal.stories.map((item) => ({ id: item.id, label: item.title }))} onDelete={admin ? (id, label) => remove("stories", id, label) : undefined} />
      <EntryList title="Мэдээ" rows={portal.posts.map((item) => ({ id: item.id, label: item.title }))} onDelete={admin ? (id, label) => remove("posts", id, label) : undefined} />
      <EntryList title="Хуанли" rows={portal.events.map((item) => ({ id: item.id, label: item.title }))} onDelete={admin ? (id, label) => remove("events", id, label) : undefined} />
      <EntryList title="Зураг" rows={portal.photos.map((item) => ({ id: item.id, label: item.caption }))} onDelete={admin ? (id, label) => remove("photos", id, label) : undefined} />
    </div>
  );

  async function decide(userId: string, status: "member" | "admin" | "rejected") {
    try {
      await decideMembership({ data: { userId, status } });
      await changed("Төлөв шинэчлэгдлээ.");
    } catch (err) {
      setError(errorText(err));
    }
  }
}

function StoryForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("memory");
  const [era, setEra] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await saveStory({ data: { title, body, kind, era, personId: null } });
      setTitle("");
      setBody("");
      await onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <section id="stories" className="grid gap-4">
      <h2 className="font-display text-3xl">Түүх, дурсамж нэмэх</h2>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Гарчиг"><input className="control" required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Төрөл">
          <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="origin">Гарал</option>
            <option value="notable">Алдарт хүн</option>
            <option value="memory">Дурсамж</option>
          </select>
        </Field>
        <Field label="Үе"><input className="control" value={era} onChange={(e) => setEra(e.target.value)} /></Field>
        <Field label="Агуулга"><textarea className="control min-h-36" required value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        {error ? <Alert>{error}</Alert> : null}
        <button className="btn btn-primary w-fit" type="submit">Нэмэх</button>
      </form>
    </section>
  );
}

function PostForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState("announcement");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await savePost({ data: { title, body, kind } });
      setTitle("");
      setBody("");
      await onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <section id="posts" className="grid gap-4">
      <h2 className="font-display text-3xl">Мэдээ, зарлал нэмэх</h2>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Гарчиг"><input className="control" required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Төрөл">
          <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="announcement">Зарлал</option>
            <option value="news">Мэдээ</option>
          </select>
        </Field>
        <Field label="Агуулга"><textarea className="control min-h-32" required value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        {error ? <Alert>{error}</Alert> : null}
        <button className="btn btn-primary w-fit" type="submit">Нэмэх</button>
      </form>
    </section>
  );
}

function EventForm({ people, onSaved }: { people: { id: number; givenName: string; patronymic: string | null }[]; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("reunion");
  const [eventDate, setEventDate] = useState("");
  const [place, setPlace] = useState("");
  const [details, setDetails] = useState("");
  const [personId, setPersonId] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await saveEvent({ data: { title, kind, eventDate, place, details, personId: personId ? Number(personId) : null } });
      setTitle("");
      setDetails("");
      await onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <section id="events" className="grid gap-4">
      <h2 className="font-display text-3xl">Хуанлид нэмэх</h2>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Гарчиг"><input className="control" required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Огноо"><input className="control" type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} /></Field>
        <Field label="Төрөл">
          <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="reunion">Уулзалт</option>
            <option value="memorial">Дурсгал</option>
            <option value="birthday">Төрсөн өдөр</option>
            <option value="other">Бусад</option>
          </select>
        </Field>
        <Field label="Газар"><input className="control" value={place} onChange={(e) => setPlace(e.target.value)} /></Field>
        <Field label="Холбоотой хүн">
          <select className="control" value={personId} onChange={(e) => setPersonId(e.target.value)}>
            <option value="">Байхгүй</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>{fullName(person)}</option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Дэлгэрэнгүй"><textarea className="control min-h-28" value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <button className="btn btn-primary w-fit" type="submit">Нэмэх</button>
      </form>
    </section>
  );
}

function PhotoForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const [album, setAlbum] = useState("Цуглаан");
  const [caption, setCaption] = useState("");
  const [year, setYear] = useState("");
  const [imageData, setImageData] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await savePhoto({ data: { album, caption, year, imageData } });
      setCaption("");
      setImageData("");
      await onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="photos" className="grid gap-4">
      <h2 className="font-display text-3xl">Зураг нэмэх</h2>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Цомог"><input className="control" required value={album} onChange={(e) => setAlbum(e.target.value)} /></Field>
        <Field label="Тайлбар"><input className="control" required value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
        <Field label="Он"><input className="control" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} placeholder="1998" /></Field>
        <Field label="Зураг">
          <input
            className="control"
            type="file"
            accept="image/*"
            required={!imageData}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                setImageData(await fileToJpeg(file));
                setError(null);
              } catch (err) {
                setError(errorText(err));
              }
            }}
          />
        </Field>
        {imageData ? <img src={imageData} alt="" className="frame-photo max-w-sm rounded-lg object-cover" /> : null}
        {error ? <Alert>{error}</Alert> : null}
        <button className="btn btn-primary w-fit" type="submit" disabled={busy || !imageData}>
          {busy ? "Хадгалж байна" : "Зураг хадгалах"}
        </button>
      </form>
    </section>
  );
}

function EntryList({
  title,
  rows,
  onDelete,
}: {
  title: string;
  rows: { id: number; label: string }[];
  onDelete?: (id: number, label: string) => void;
}) {
  if (!onDelete) return null;
  return (
    <section className="grid gap-2">
      <h2 className="font-display text-2xl">{title} устгах</h2>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>{row.label}</span>
            <button type="button" className="btn btn-danger" onClick={() => onDelete(row.id, row.label)}>
              Устгах
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
