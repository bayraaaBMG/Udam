import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, CircleCheck, Clock, FileText, Images, KeyRound, Link2, Lock, Settings2 } from "lucide-react";
import { useClan } from "@/lib/clan/context";
import { errorText, formatMnDate, fullName } from "@/lib/clan/format";
import { useRefreshArchive } from "@/lib/clan/hooks";
import { confirmSuccession, saveAccessRule, saveStewardship } from "@/lib/clan/memories";
import type { AccessArea, AccessRule, Audience, Consent, Governance, PublicPerson } from "@/lib/clan/types";
import { Alert, Avatar, cn } from "./ui";

const AREA: Record<AccessArea, { label: string; icon: typeof Images }> = {
  memories: { label: "Дурсамж, гэр бүлийн түүх", icon: Images },
  documents: { label: "Хувийн баримтууд", icon: FileText },
  health: { label: "Эрүүл мэндийн түүх", icon: Lock },
};

const CONSENT_LABEL: Record<Consent, string> = {
  owner_edits: "Эзэмшигч шийднэ",
  per_item: "Тус бүрээр олгоно",
  separate: "Тусдаа зөвшөөрөл",
};

function audienceLabel(audience: Audience, members: number) {
  if (audience === "family") return `Гэр бүлийн ${members} гишүүн`;
  if (audience === "selected") return "Сонгосон гишүүд";
  return "Зөвхөн эзэмшигч";
}

export function AccessTable({ governance }: { governance: Governance }) {
  const { membership } = useClan();
  const admin = membership?.status === "admin";
  const refresh = useRefreshArchive();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(rule: AccessRule) {
    setError(null);
    try {
      await saveAccessRule({ data: rule });
      await refresh();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-xl">Хэн юуг харах вэ?</h2>
        {admin ? (
          <button type="button" className="link" onClick={() => setEditing((v) => !v)}>
            {editing ? "Болсон" : "Эрх тохируулах"} <ArrowRight size={14} aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[30rem] text-sm">
          <thead>
            <tr className="text-left text-[11px] tracking-wider text-muted uppercase">
              <th className="py-2 font-semibold">Агуулга</th>
              <th className="py-2 font-semibold">Хандах эрх</th>
              <th className="py-2 font-semibold">Зөвшөөрөл</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {governance.rules.map((rule) => {
              const Icon = AREA[rule.area].icon;
              return (
                <tr key={rule.area}>
                  <td className="py-3 pr-3">
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} className="text-accent" aria-hidden /> {AREA[rule.area].label}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-muted">
                    {editing ? (
                      <select
                        aria-label={`${AREA[rule.area].label}: хандах эрх`}
                        className="control min-h-9 py-1 text-sm"
                        value={rule.audience}
                        onChange={(e) => void update({ ...rule, audience: e.target.value as Audience })}
                      >
                        <option value="family">Гэр бүлийн бүх гишүүн</option>
                        <option value="selected">Сонгосон гишүүд</option>
                        <option value="owner">Зөвхөн эзэмшигч</option>
                      </select>
                    ) : (
                      audienceLabel(rule.audience, governance.memberCount)
                    )}
                  </td>
                  <td className="py-3 text-accent">
                    {editing ? (
                      <select
                        aria-label={`${AREA[rule.area].label}: зөвшөөрөл`}
                        className="control min-h-9 py-1 text-sm"
                        value={rule.consent}
                        onChange={(e) => void update({ ...rule, consent: e.target.value as Consent })}
                      >
                        {(Object.keys(CONSENT_LABEL) as Consent[]).map((key) => (
                          <option key={key} value={key}>
                            {CONSENT_LABEL[key]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      CONSENT_LABEL[rule.consent]
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing ? (
        <p className="mt-3 text-xs text-muted">
          «Дурсамж»-ийн хандах эрх нь шинэ дурсамж нэмэхэд санал болгох харах хүрээ болно. Гишүүн дурсамж бүрдээ өөрчилж болно.
        </p>
      ) : null}
      {error ? <div className="mt-3"><Alert>{error}</Alert></div> : null}
    </section>
  );
}

export function StewardshipCard({
  governance,
  people,
  compact,
}: {
  governance: Governance;
  people: PublicPerson[];
  compact?: boolean;
}) {
  const { membership } = useClan();
  const refresh = useRefreshArchive();
  const admin = membership?.status === "admin";
  const byId = new Map(people.map((p) => [p.id, p]));
  const { stewardship } = governance;
  const custodian = stewardship.custodianId ? byId.get(stewardship.custodianId) : undefined;
  const successor = stewardship.successorId ? byId.get(stewardship.successorId) : undefined;
  const iAmSuccessor = successor != null && membership?.personId === successor.id;
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await confirmSuccession();
      await refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid content-start gap-3 rounded-xl bg-accent-soft p-5">
      <h2 className="flex items-center gap-2 font-display text-xl">
        <Link2 size={18} aria-hidden /> Сангийн залгамжлал
      </h2>
      <p className="text-sm text-muted">Дурсамжуудаа дараагийн үед хариуцлагатайгаар хүргэх гэр бүлийн төлөвлөгөө.</p>

      {editing ? (
        <StewardshipForm governance={governance} people={people} onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="grid gap-2 rounded-lg bg-card/70 p-3">
            <Holder person={custodian} role="Одоогийн хариуцагч" icon="key" />
            <Holder person={successor} role="Дараагийн хариуцагч" icon={stewardship.successorConfirmedAt ? "done" : "wait"} />
          </div>
          <p className="text-xs text-muted">
            {!successor
              ? "Дараагийн хариуцагч товлогдоогүй байна."
              : stewardship.successorConfirmedAt
                ? `${successor.givenName} ${formatMnDate(stewardship.successorConfirmedAt)}-нд залгамжлалыг баталгаажуулсан. Хувийн агуулгын эрх автоматаар шилжихгүй.`
                : `${successor.givenName} баталгаажуулаагүй байна. Батлахад одоогийн хариуцагчид мэдэгдэнэ.`}
          </p>
          {stewardship.planNote && !compact ? <p className="text-sm whitespace-pre-line">{stewardship.planNote}</p> : null}
          <div className="flex flex-wrap items-center gap-3">
            {iAmSuccessor && !stewardship.successorConfirmedAt ? (
              <button type="button" className="btn btn-primary min-h-9" disabled={busy} onClick={confirm}>
                Залгамжлалыг батлах
              </button>
            ) : null}
            {admin ? (
              <button type="button" className="link" onClick={() => setEditing(true)}>
                <Settings2 size={14} aria-hidden /> Төлөвлөгөө засах
              </button>
            ) : null}
            {compact ? (
              <Link to="/tree" search={{ tab: "access" }} className="link">
                Төлөвлөгөө харах <ArrowRight size={14} aria-hidden />
              </Link>
            ) : null}
          </div>
        </>
      )}
      {error ? <Alert>{error}</Alert> : null}
      <p className="text-[11px] text-muted">Энэ нь сангийн хандалтыг зохицуулах төлөвлөгөө бөгөөд хууль ёсны өв залгамжлалын баримт биш.</p>
    </section>
  );
}

function Holder({ person, role, icon }: { person?: PublicPerson; role: string; icon: "key" | "done" | "wait" }) {
  return (
    <div className="flex items-center gap-3">
      {person ? (
        <Avatar name={person.givenName} seed={person.id} size={32} />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-full border border-dashed border-faint text-faint">?</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{person ? fullName(person) : "Сонгоогүй"}</span>
        <span className="block text-xs text-muted">{role}</span>
      </span>
      {icon === "key" ? (
        <KeyRound size={16} className="text-accent" aria-hidden />
      ) : icon === "done" ? (
        <CircleCheck size={17} className="text-accent" aria-label="Баталгаажсан" />
      ) : person ? (
        <Clock size={16} className="text-gold" aria-label="Хүлээгдэж байна" />
      ) : null}
    </div>
  );
}

function StewardshipForm({ governance, people, onDone }: { governance: Governance; people: PublicPerson[]; onDone: () => void }) {
  const refresh = useRefreshArchive();
  const living = people.filter((p) => !p.deathDate);
  const [custodianId, setCustodianId] = useState(String(governance.stewardship.custodianId ?? ""));
  const [successorId, setSuccessorId] = useState(String(governance.stewardship.successorId ?? ""));
  const [planNote, setPlanNote] = useState(governance.stewardship.planNote ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await saveStewardship({
        data: { custodianId: custodianId ? Number(custodianId) : null, successorId: successorId ? Number(successorId) : null, planNote },
      });
      await refresh();
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const select = (value: string, set: (v: string) => void, label: string) => (
    <label className="grid gap-1 text-xs text-muted">
      {label}
      <select className="control text-sm" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Сонгоогүй</option>
        {living.map((person) => (
          <option key={person.id} value={person.id}>
            {fullName(person)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-lg bg-card p-3">
      {select(custodianId, setCustodianId, "Одоогийн хариуцагч")}
      {select(successorId, setSuccessorId, "Дараагийн хариуцагч")}
      <label className="grid gap-1 text-xs text-muted">
        Тэмдэглэл (заавал биш)
        <textarea className="control min-h-20 text-sm" value={planNote} onChange={(e) => setPlanNote(e.target.value)} placeholder="Хэзээ, ямар нөхцөлд шилжүүлэх вэ?" />
      </label>
      <p className="text-[11px] text-muted">Залгамжлагчийг солиход өмнөх баталгаажуулалт цуцлагдана.</p>
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex gap-2">
        <button type="submit" className={cn("btn btn-primary min-h-9")} disabled={busy}>
          Хадгалах
        </button>
        <button type="button" className="btn btn-ghost min-h-9" onClick={onDone}>
          Болих
        </button>
      </div>
    </form>
  );
}
