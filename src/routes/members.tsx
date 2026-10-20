import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SignInGate } from "@/lib/auth/gates";
import { useClan } from "@/components/shell";
import { Note, PageHeader } from "@/components/ui";
import { getContacts, getPortal } from "@/lib/clan/api";
import { fullName, norm, years } from "@/lib/clan/format";
import type { PrivatePerson } from "@/lib/clan/types";

export const Route = createFileRoute("/members")({
  loader: () => getPortal(),
  component: MembersPage,
});

function MembersPage() {
  const { people } = Route.useLoaderData();
  const { membership, ready } = useClan();
  const [query, setQuery] = useState("");
  const [privatePeople, setPrivatePeople] = useState<PrivatePerson[] | null>(null);
  const allowed = membership?.status === "member" || membership?.status === "admin";

  useEffect(() => {
    if (!allowed) {
      setPrivatePeople(null);
      return;
    }
    let cancel = false;
    getContacts()
      .then((result) => {
        if (!cancel) setPrivatePeople(result.allowed ? result.people : []);
      })
      .catch(() => {
        if (!cancel) setPrivatePeople([]);
      });
    return () => {
      cancel = true;
    };
  }, [allowed]);

  const needle = norm(query.trim());
  const rows = (privatePeople ?? people).filter((person) => !needle || norm(fullName(person)).includes(needle));

  return (
    <div className="grid gap-6">
      <PageHeader
        kicker="Гишүүд"
        title="Овгийн хүмүүс"
        lede="Нэр, үе нь нээлттэй. Утас, и-мэйл, хаяг зөвхөн баталгаажсан гишүүнд харагдана."
      />
      {!ready ? <div className="skeleton h-12 rounded-sm" /> : null}
      {ready && !allowed ? (
        <Note>
          Дотоод холбоо хаалттай.{" "}
          <SignInGate fallback={<Link to="/login" className="text-accent underline-offset-4 hover:underline">Нэвтэрч</Link>}>
            <Link to="/join" className="text-accent underline-offset-4 hover:underline">
              удам баталгаажуулах хүсэлт
            </Link>
          </SignInGate>{" "}
          илгээнэ үү.
        </Note>
      ) : null}
      <input className="control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Нэрээр хайх" aria-label="Нэрээр хайх" />
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((person) => {
          const secret = privatePeople?.find((item) => item.id === person.id);
          return (
            <li key={person.id} className="grid gap-1 py-4">
              <Link to="/people/$personId" params={{ personId: String(person.id) }} className="font-display text-2xl">
                {fullName(person)}
              </Link>
              <p className="text-muted">
                {years(person.birthDate, person.deathDate)}
                {person.residence ? ` · ${person.residence}` : ""}
              </p>
              {secret ? (
                <p>{[secret.phone, secret.email, secret.address].filter(Boolean).join(" · ") || "Холбоо бүртгэлгүй"}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
