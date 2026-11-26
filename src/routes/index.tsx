import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Archive, ArrowRight, Lock, Mail, MessageCircle } from "lucide-react";
import { InlineAudio } from "@/components/audio-player";
import { kindLabel, mediaBadge, MemoryCover, memoryDate } from "@/components/memory-bits";
import { useClan } from "@/components/shell";
import { Avatar, useMounted } from "@/components/ui";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getPortal } from "@/lib/clan/api";
import { generationCount, upcomingMarks } from "@/lib/clan/dates";
import { dayBadge, fullName, longMnDate } from "@/lib/clan/format";
import { useIsMember, useLibrary } from "@/lib/clan/hooks";
import type { MemorySummary, Portal, PublicPerson } from "@/lib/clan/types";

export const Route = createFileRoute("/")({
  loader: () => getPortal(),
  component: Home,
});

function relativeDay(iso: string, today: string) {
  const days = Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "өнөөдөр";
  if (days === 1) return "өчигдөр";
  if (days < 30) return `${days} өдрийн өмнө`;
  return memoryDate({ happenedOn: null, happenedYear: null, createdAt: iso });
}

function shortName(person: PublicPerson | undefined) {
  if (!person) return null;
  return person.patronymic ? `${person.patronymic.charAt(0)}. ${person.givenName}` : person.givenName;
}

function Home() {
  const portal = Route.useLoaderData();
  const { user } = useCurrentUserState();
  const { membership } = useClan();
  const { member, ready } = useIsMember();
  const library = useLibrary();
  const memories = library.data?.memories ?? [];
  const byId = new Map(portal.people.map((p) => [p.id, p]));
  const me = membership?.personId ? byId.get(membership.personId) : undefined;
  const mounted = useMounted();
  const firstName = mounted ? (me?.givenName ?? user?.displayName?.split(" ")[0] ?? null) : null;
  const generations = generationCount(portal.people).count;

  return (
    <div className="grid gap-7">
      <section className="flex flex-wrap items-end justify-between gap-5">
        <div className="grid gap-2">
          <p className="kicker">{longMnDate(portal.today)}</p>
          <h1 className="font-display text-3xl leading-tight sm:text-[2.5rem]">
            {firstName ? `Тавтай морил, ${firstName}.` : "Тавтай морил."}
          </h1>
          <p className="text-muted">Бидний түүх өдөр бүр нэгэн дурсамжаар баяждаг.</p>
        </div>
        <dl className="flex gap-7 sm:gap-9">
          <Stat value={portal.people.length} label="гишүүн" />
          <Stat value={generations} label="үе" />
          <Stat value={member ? memories.length : "—"} label="дурсамж" />
        </dl>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        {member ? (
          <FeaturedMemory memory={pickFeatured(memories)} byId={byId} loading={library.isPending} />
        ) : (
          <GuestHero signedIn={mounted && Boolean(user)} ready={mounted && ready} />
        )}
        <Upcoming portal={portal} />
      </section>

      {member ? <Recent memories={memories} today={portal.today} byId={byId} loading={library.isPending} /> : <LockedLibrary />}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <WeeklyQuestion member={member} byId={byId} />
        <Preserve memories={memories} member={member} />
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="grid justify-items-end">
      <dd className="font-display text-3xl leading-none tabular-nums">{typeof value === "number" ? value.toLocaleString("en-US") : value}</dd>
      <dt className="mt-1 text-xs text-muted">{label}</dt>
    </div>
  );
}

function pickFeatured(memories: MemorySummary[]) {
  return (
    memories.find((m) => m.kind === "audio" && m.cover) ??
    memories.find((m) => m.kind === "audio") ??
    memories.find((m) => m.cover && m.media.length && !m.cover.url.startsWith("/media/")) ??
    memories.find((m) => m.cover) ??
    null
  );
}

function FeaturedMemory({
  memory,
  byId,
  loading,
}: {
  memory: MemorySummary | null;
  byId: Map<number, PublicPerson>;
  loading: boolean;
}) {
  if (loading) return <div className="skeleton min-h-[18rem] rounded-2xl" />;
  if (!memory) {
    return (
      <HeroFrame image="/media/steppe.jpg">
        <p className="kicker text-white/80">— Эхний дурсамж</p>
        <h2 className="max-w-md font-display text-3xl leading-tight text-white">Гэр бүлийнхээ анхны түүхийг үлдээгээрэй</h2>
        <Link to="/memories/new" className="btn w-fit bg-white text-accent">
          Дурсамж нэмэх
        </Link>
      </HeroFrame>
    );
  }
  const audio = memory.media.find((item) => item.contentType.startsWith("audio/"));
  const narrator = shortName(byId.get(memory.peopleIds[0] ?? -1));
  return (
    <HeroFrame image={memory.cover?.url ?? "/media/steppe.jpg"}>
      <p className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.12em] text-white/80 uppercase">
        <span className="h-px w-6 bg-white/70" aria-hidden /> Энэ долоо хоногийн түүх
      </p>
      <h2 className="max-w-md font-display text-3xl leading-tight text-white sm:text-[2.1rem]">
        <Link to="/memories/$memoryId" params={{ memoryId: String(memory.id) }} className="hover:underline">
          {memory.title}
        </Link>
      </h2>
      <p className="text-sm text-white/85">
        {[narrator ?? memory.authorName, memoryDate(memory)].filter(Boolean).join(" · ")}
      </p>
      {audio ? <InlineAudio src={audio.url} durationSec={audio.durationSec} /> : null}
    </HeroFrame>
  );
}

function HeroFrame({ image, children }: { image: string; children: ReactNode }) {
  return (
    <article className="relative isolate flex min-h-[18rem] overflow-hidden rounded-2xl bg-accent sm:min-h-[20rem]">
      <img src={image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/35 to-transparent" aria-hidden />
      <div className="grid content-end gap-3 p-6 sm:p-8">{children}</div>
    </article>
  );
}

function GuestHero({ signedIn, ready }: { signedIn: boolean; ready: boolean }) {
  return (
    <HeroFrame image="/media/steppe.jpg">
      <p className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.12em] text-white/80 uppercase">
        <span className="h-px w-6 bg-white/70" aria-hidden /> Гэр бүлийн хувийн орон зай
      </p>
      <h2 className="max-w-lg font-display text-3xl leading-tight text-white sm:text-[2.1rem]">
        Дурсамж, ургийн мод, өв залгамжлал — нэг дор
      </h2>
      <p className="max-w-md text-sm text-white/85">
        Зураг, дуу хоолой, захидлаа үе дамжуулан хадгална. Зөвхөн баталгаажсан гишүүд харна.
      </p>
      {ready ? (
        <div className="flex flex-wrap gap-2">
          {signedIn ? (
            <Link to="/join" className="btn bg-white text-accent">
              Удам холбох хүсэлт
            </Link>
          ) : (
            <Link to="/login" className="btn bg-white text-accent">
              Нэвтрэх
            </Link>
          )}
          <Link to="/tree" className="btn border border-white/50 text-white hover:bg-white/10">
            Угийн мод үзэх
          </Link>
        </div>
      ) : null}
    </HeroFrame>
  );
}

function Upcoming({ portal }: { portal: Portal }) {
  const items = upcomingMarks(portal.today, portal.people, portal.events).slice(0, 3);
  const [copied, setCopied] = useState(false);
  return (
    <aside className="card grid content-start gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl">Ойрын өдрүүд</h2>
        <Link to="/calendar" className="link">
          Хуанли <ArrowRight size={14} aria-hidden />
        </Link>
      </div>
      <ul className="grid gap-3">
        {items.map((item) => {
          const badge = dayBadge(item.date);
          return (
            <li key={`${item.date}-${item.title}`} className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center content-center rounded-lg bg-sand">
                <span className="font-display text-lg leading-none">{badge.day}</span>
                <span className="text-[10px] text-muted">{badge.month}</span>
              </span>
              <span className="min-w-0">
                <a href={item.href} className="block truncate text-sm font-semibold hover:underline">
                  {item.title}
                </a>
                <span className="block truncate text-xs text-muted">{item.detail ?? "Гэр бүлийн өдөр"}</span>
              </span>
            </li>
          );
        })}
        {!items.length ? <li className="text-sm text-muted">Ойрын өдөр бүртгэгдээгүй.</li> : null}
      </ul>
      <button
        type="button"
        className="flex items-center gap-2 border-t border-line pt-3 text-left text-[13px] font-medium text-accent"
        onClick={async () => {
          const url = `${window.location.origin}/join`;
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2400);
          } catch {
            window.prompt("Урилгын холбоос", url);
          }
        }}
      >
        <Mail size={15} aria-hidden />
        {copied ? "Урилгын холбоос хуулагдлаа" : "Гэр бүлийн гишүүн урих"}
        <ArrowRight size={13} className="ml-auto -rotate-45" aria-hidden />
      </button>
    </aside>
  );
}

function Recent({
  memories,
  today,
  byId,
  loading,
}: {
  memories: MemorySummary[];
  today: string;
  byId: Map<number, PublicPerson>;
  loading: boolean;
}) {
  const recent = memories.slice(0, 3);
  return (
    <section className="grid gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl">Саяхан нэмэгдсэн дурсамж</h2>
        <Link to="/memories" className="link">
          Бүгдийг үзэх <ArrowRight size={14} aria-hidden />
        </Link>
      </div>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-64 rounded-xl" />
          ))}
        </div>
      ) : recent.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((memory) => {
            const tagged = memory.peopleIds.map((id) => shortName(byId.get(id))).filter(Boolean);
            return (
              <article key={memory.id} className="card relative overflow-hidden">
                <div className="aspect-[16/9] overflow-hidden bg-paper-2">
                  <MemoryCover memory={memory} />
                </div>
                <div className="grid gap-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="kicker">
                      {kindLabel(memory)}
                      {memory.kind === "photo" ? ` · ${mediaBadge(memory).text}` : ""}
                    </p>
                    <span className="text-[11px] text-muted tabular-nums">{memoryDate(memory)}</span>
                  </div>
                  <h3 className="font-display text-lg leading-snug">
                    <Link
                      to="/memories/$memoryId"
                      params={{ memoryId: String(memory.id) }}
                      className="after:absolute after:inset-0 after:content-['']"
                    >
                      {memory.title}
                    </Link>
                  </h3>
                  <p className="truncate text-xs text-muted">
                    {memory.authorName ?? "Гишүүн"} нэмсэн
                    {tagged.length ? ` · ${tagged.slice(0, 2).join(", ")}` : ""} · {relativeDay(memory.createdAt, today)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card p-6 text-sm text-muted">
          Одоохондоо дурсамж алга.{" "}
          <Link to="/memories/new" className="font-semibold text-accent">
            Эхнийхийг нэмэх
          </Link>
        </div>
      )}
    </section>
  );
}

function LockedLibrary() {
  return (
    <section className="card flex flex-wrap items-center gap-4 p-5">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent">
        <Lock size={18} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-xl">Дурсамжийн сан зөвхөн гишүүдэд</h2>
        <p className="text-sm text-muted">Нэвтэрч, удам холбох хүсэлтээ админаар батлуулсны дараа нээгдэнэ.</p>
      </div>
      <Link to="/join" className="btn btn-secondary">
        Удам холбох
      </Link>
    </section>
  );
}

function WeeklyQuestion({ member, byId }: { member: boolean; byId: Map<number, PublicPerson> }) {
  const library = useLibrary();
  const prompt = library.data?.prompt;
  const question = prompt?.question ?? "Таны бага насны хамгийн дулаахан дурсамж юу вэ?";
  const faces = (prompt?.answerPeopleIds ?? []).map((id) => byId.get(id)).filter((p): p is PublicPerson => Boolean(p));
  return (
    <section className="grid gap-3 rounded-xl bg-accent-soft p-5 sm:p-6">
      <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-accent uppercase">
        <MessageCircle size={14} aria-hidden /> Энэ долоо хоногийн асуулт
      </p>
      <h2 className="font-display text-xl leading-snug sm:text-2xl">{question}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {faces.length ? (
          <span className="flex -space-x-2">
            {faces.map((person) => (
              <Avatar key={person.id} name={person.givenName} seed={person.id} size={26} className="ring-2 ring-accent-soft" />
            ))}
          </span>
        ) : null}
        <span className="text-xs text-muted">
          {prompt?.answers
            ? `${faces[0] ? fullName(faces[0]) : "Гишүүд"}${prompt.answers > 1 ? ` болон ${prompt.answers - 1} хүн` : ""} хариулсан`
            : "Анхны хариултыг та өгөөрэй"}
        </span>
        {member && prompt ? (
          <Link to="/memories/new" search={{ prompt: String(prompt.id) }} className="link">
            Хариулах <ArrowRight size={14} aria-hidden />
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function Preserve({ memories, member }: { memories: MemorySummary[]; member: boolean }) {
  const undated = memories.filter((m) => !m.happenedOn && !m.happenedYear).length;
  return (
    <aside className="card grid content-start gap-2 p-5">
      <h2 className="flex items-center gap-2 font-display text-lg">
        <Archive size={17} aria-hidden /> Өв соёлоо хамгаалъя
      </h2>
      <p className="text-sm text-muted">
        {!member
          ? "Гэр бүлийн баримт, зураг, дуу хоолойг нэг дор найдвартай хадгална."
          : undated
            ? `Эх файлууд хадгалагдсан. ${undated} дурсамжийн огноог нягтлах шаардлагатай.`
            : "Эх файлууд хадгалагдсан. Бүх дурсамж огноотой байна."}
      </p>
      <Link to="/storage" className="link mt-1">
        Хадгалалтын төлөвлөгөө үзэх <ArrowRight size={14} aria-hidden />
      </Link>
    </aside>
  );
}
