import { useState, type FormEvent } from "react";
import { savePerson } from "@/lib/clan/api";
import { errorText, fullName } from "@/lib/clan/format";
import type { Gender, PrivatePerson, PublicPerson } from "@/lib/clan/types";
import { Alert, Field } from "./ui";

export function PersonForm({
  people,
  initial,
  onSaved,
}: {
  people: PublicPerson[];
  initial: PrivatePerson | null;
  onSaved: (id: number) => void;
}) {
  const [givenName, setGivenName] = useState(initial?.givenName ?? "");
  const [patronymic, setPatronymic] = useState(initial?.patronymic ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "other");
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? "");
  const [deathDate, setDeathDate] = useState(initial?.deathDate ?? "");
  const [birthPlace, setBirthPlace] = useState(initial?.birthPlace ?? "");
  const [residence, setResidence] = useState(initial?.residence ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [bio, setBio] = useState(initial?.bio ?? "");
  const [fatherId, setFatherId] = useState(initial?.fatherId ? String(initial.fatherId) : "");
  const [motherId, setMotherId] = useState(initial?.motherId ? String(initial.motherId) : "");
  const [spouseId, setSpouseId] = useState(initial?.spouseId ? String(initial.spouseId) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = people.filter((person) => person.id !== initial?.id);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await savePerson({
        data: {
          id: initial?.id ?? null,
          givenName,
          patronymic,
          gender,
          birthDate,
          deathDate,
          birthPlace,
          residence,
          phone,
          email,
          address,
          bio,
          fatherId: fatherId ? Number(fatherId) : null,
          motherId: motherId ? Number(motherId) : null,
          spouseId: spouseId ? Number(spouseId) : null,
        },
      });
      onSaved(result.id);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Нэр">
          <input className="control" required value={givenName} onChange={(event) => setGivenName(event.target.value)} />
        </Field>
        <Field label="Эцгийн нэр">
          <input className="control" value={patronymic} onChange={(event) => setPatronymic(event.target.value)} placeholder="Доржийн" />
        </Field>
        <Field label="Хүйс">
          <select className="control" value={gender} onChange={(event) => setGender(event.target.value as Gender)}>
            <option value="male">Эрэгтэй</option>
            <option value="female">Эмэгтэй</option>
            <option value="other">Бусад</option>
          </select>
        </Field>
        <Field label="Төрсөн өдөр">
          <input className="control" type="date" value={birthDate ?? ""} onChange={(event) => setBirthDate(event.target.value)} />
        </Field>
        <Field label="Өөд болсон өдөр">
          <input className="control" type="date" value={deathDate ?? ""} onChange={(event) => setDeathDate(event.target.value)} />
        </Field>
        <Field label="Төрсөн газар">
          <input className="control" value={birthPlace ?? ""} onChange={(event) => setBirthPlace(event.target.value)} />
        </Field>
        <Field label="Амьдардаг газар">
          <input className="control" value={residence ?? ""} onChange={(event) => setResidence(event.target.value)} />
        </Field>
        <Field label="Утас (зөвхөн гишүүнд)">
          <input className="control" value={phone ?? ""} onChange={(event) => setPhone(event.target.value)} />
        </Field>
        <Field label="И-мэйл (зөвхөн гишүүнд)">
          <input className="control" value={email ?? ""} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Хаяг (зөвхөн гишүүнд)">
          <input className="control" value={address ?? ""} onChange={(event) => setAddress(event.target.value)} />
        </Field>
        <Relation label="Эцэг" value={fatherId} onChange={setFatherId} people={options} />
        <Relation label="Эх" value={motherId} onChange={setMotherId} people={options} />
        <Relation label="Хань" value={spouseId} onChange={setSpouseId} people={options} />
      </div>
      <Field label="Товч намтар">
        <textarea className="control min-h-32" value={bio ?? ""} onChange={(event) => setBio(event.target.value)} />
      </Field>
      {error ? <Alert>{error}</Alert> : null}
      <button className="btn btn-primary w-fit" type="submit" disabled={busy}>
        {busy ? "Хадгалж байна" : initial ? "Хадгалах" : "Хүн нэмэх"}
      </button>
    </form>
  );
}

function Relation({
  label,
  value,
  onChange,
  people,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  people: PublicPerson[];
}) {
  return (
    <Field label={label}>
      <select className="control" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Байхгүй</option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {fullName(person)}
          </option>
        ))}
      </select>
    </Field>
  );
}
