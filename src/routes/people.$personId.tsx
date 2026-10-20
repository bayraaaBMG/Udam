import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useClan } from "@/components/shell";
import { PageHeader } from "@/components/ui";
import { getContacts, getPortal } from "@/lib/clan/api";
import { formatMnDate, fullName, GENDER_LABEL, years } from "@/lib/clan/format";
import { relate } from "@/lib/clan/kinship";
import type { PrivatePerson, PublicPerson } from "@/lib/clan/types";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/people/$personId")({
  loader: () => getPortal(),
  component: PersonPage,
});

function PersonPage() {
  const portal = Route.useLoaderData();
  const { personId } = Route.useParams();
  const person = portal.people.find((item) => item.id === Number(personId)) ?? null;
  const byId = new Map(portal.people.map((item) => [item.id, item]));
  const { user } = useCurrentUserState();
  const { membership } = useClan();
  const [contacts, setContacts] = useState<PrivatePerson[] | null>(null);

  useEffect(() => {
    if (!user) {
      setContacts(null);
      return;
    }
    let cancel = false;
    getContacts()
      .then((result) => {
        if (!cancel) setContacts(result.allowed ? result.people : []);
      })
      .catch(() => {
        if (!cancel) setContacts([]);
      });
    return () => {
      cancel = true;
    };
  }, [user?.id]);

  if (!person) return <PageHeader title="Хүн олдсонгүй" lede="Энэ бүртгэл архивт алга." />;

  const spouse = person.spouseId ? byId.get(person.spouseId) : undefined;
  const father = person.fatherId ? byId.get(person.fatherId) : undefined;
  const mother = person.motherId ? byId.get(person.motherId) : undefined;
  const children = portal.people.filter((item) => item.fatherId === person.id || item.motherId === person.id);
  const siblings = portal.people.filter((item) => {
    if (item.id === person.id) return false;
    const sameFather = person.fatherId != null && item.fatherId === person.fatherId;
    const sameMother = person.motherId != null && item.motherId === person.motherId;
    return sameFather || sameMother;
  });
  const priv = contacts?.find((item) => item.id === person.id);
  const editor = membership?.status === "member" || membership?.status === "admin";
  const linked = membership?.personId ? byId.get(membership.personId) : undefined;
  const fromMe = linked && linked.id !== person.id ? relate(linked, person, portal.people) : null;

  return (
    <article className="grid max-w-3xl gap-8">
      <header className="grid gap-3">
        <p className="text-sm font-medium text-accent">Хуурч овог · {GENDER_LABEL[person.gender]}</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{fullName(person)}</h1>
        <p className="text-xl text-muted tabular-nums">{years(person.birthDate, person.deathDate) || "Он тодорхойгүй"}</p>
      </header>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Fact label="Төрсөн" value={datePlace(person.birthDate, person.birthPlace)} />
        <Fact label="Өөд болсон" value={person.deathDate ? formatMnDate(person.deathDate) : "Амьд"} />
        <Fact label="Амьдардаг газар" value={person.residence} />
        <Fact label="Холбоо" value={priv ? contactLine(priv) : user ? (contacts ? "Гишүүнд хаалттай" : "Шалгаж байна") : "Нэвтэрч, баталгаажсаны дараа"} />
      </dl>
      {person.bio ? <p className="text-lg leading-relaxed">{person.bio}</p> : null}
      <section className="grid gap-3">
        <h2 className="font-display text-2xl">Холбоос</h2>
        <ul className="grid gap-2">
          <Rel label="Эцэг" person={father} />
          <Rel label="Эх" person={mother} />
          <Rel label="Хань" person={spouse} />
          {children.map((child) => (
            <Rel key={child.id} label="Хүүхэд" person={child} />
          ))}
          {siblings.map((sib) => (
            <Rel key={sib.id} label="Ах, эгч, дүү" person={sib} />
          ))}
        </ul>
      </section>
      {fromMe && fromMe.kind !== "none" ? (
        <section className="panel grid gap-1">
          <p className="text-sm text-muted">Таны холбосон хүнээс харахад</p>
          <p className="font-display text-3xl">{fromMe.term}</p>
          <p className="text-muted">{fromMe.detail}</p>
        </section>
      ) : null}
      <Link to="/kin" search={{ ego: String(person.id), other: "" }} className="btn btn-secondary w-fit">
        Хэн нь хэн болохыг харах
      </Link>
      {editor ? (
        <Link to="/admin" search={{ person: String(person.id) }} className="btn btn-secondary w-fit">
          Энэ хүнийг засах
        </Link>
      ) : (
        <Link to="/tree" className="text-accent underline-offset-4 hover:underline">
          Мод руу буцах
        </Link>
      )}
    </article>
  );
}

function datePlace(date: string | null, place: string | null) {
  const parts = [date ? formatMnDate(date) : "", place ?? ""].filter(Boolean);
  return parts.join(" · ") || null;
}

function contactLine(person: PrivatePerson) {
  return [person.phone, person.email, person.address].filter(Boolean).join(" · ") || "Бүртгэлгүй";
}

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="border-t border-line pt-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg">{value || "—"}</dd>
    </div>
  );
}

function Rel({ label, person }: { label: string; person?: PublicPerson }) {
  if (!person) return null;
  return (
    <li>
      <Link to="/people/$personId" params={{ personId: String(person.id) }} className="text-lg">
        <span className="text-muted">{label}: </span>
        <span className="text-accent underline-offset-4 hover:underline">{fullName(person)}</span>
      </Link>
    </li>
  );
}
