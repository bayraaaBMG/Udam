import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { SignInGate } from "@/lib/auth/gates";
import { requestJoin, getPortal } from "@/lib/clan/api";
import { errorText, fullName, ROLE_LABEL } from "@/lib/clan/format";
import { useClan } from "@/components/shell";
import { Alert, Field, PageHeader, useMounted } from "@/components/ui";

export const Route = createFileRoute("/join")({
  loader: () => getPortal(),
  component: JoinPage,
});

function JoinPage() {
  const { people } = Route.useLoaderData();
  const mounted = useMounted();
  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader
        kicker="Баталгаажуулалт"
        title="Удам холбох"
        lede={`${import.meta.env.VITE_SOCIAL_LOGIN === "false" ? "И-мэйлээр" : "И-мэйл, Google эсвэл X-ээр"} нэвтэрнэ. Аль өвөг, аль айлын хүн болохоо бичнэ. Админ баталсны дараа дотоод мэдээлэл нээгдэнэ. Анхны бүртгэл овгийн админ болно.`}
      />
      {!mounted ? <div className="skeleton h-40 rounded-xl" /> : <SignInGate
        fallback={
          <Link to="/login" className="btn btn-primary w-fit">
            Нэвтрэх
          </Link>
        }
      >
        <JoinForm people={people} />
      </SignInGate>}
    </div>
  );
}

function JoinForm({ people }: { people: { id: number; givenName: string; patronymic: string | null }[] }) {
  const { membership, ready, refresh } = useClan();
  const [personId, setPersonId] = useState(membership?.personId ? String(membership.personId) : "");
  const [note, setNote] = useState(membership?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const result = await requestJoin({
        data: { personId: personId ? Number(personId) : null, note },
      });
      refresh();
      setDone(
        result.status === "admin"
          ? "Та овгийн админ боллоо. Удирдлагаас хүн, мэдээ, зураг нэмнэ."
          : result.status === "pending"
            ? "Хүсэлт илгээгдлээ. Админ баталгаажуулна."
            : `Таны төлөв: ${ROLE_LABEL[result.status]}.`,
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <div className="skeleton h-40 rounded-xl" />;

  return (
    <form onSubmit={submit} className="grid gap-4">
      {membership ? <p>Одоогийн төлөв: {ROLE_LABEL[membership.status]}.</p> : null}
      <Field label="Аль хүнтэйгээ холбох вэ">
        <select className="control" value={personId} onChange={(event) => setPersonId(event.target.value)}>
          <option value="">Сонгоогүй</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {fullName(person)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Ямар удмын хүн бэ">
        <textarea className="control min-h-36" value={note} onChange={(event) => setNote(event.target.value)} required />
      </Field>
      {error ? <Alert>{error}</Alert> : null}
      {done ? <p>{done}</p> : null}
      <button className="btn btn-primary w-fit" type="submit" disabled={busy}>
        {busy ? "Илгээж байна" : "Хүсэлт илгээх"}
      </button>
      {membership?.status === "admin" || membership?.status === "member" ? (
        <Link to="/admin" search={{ person: "" }} className="text-accent underline-offset-4 hover:underline">
          Мэдээлэл нэмэх
        </Link>
      ) : null}
    </form>
  );
}
