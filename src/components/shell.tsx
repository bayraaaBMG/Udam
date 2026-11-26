import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Archive,
  Bell,
  CalendarDays,
  ChevronsUpDown,
  FileText,
  HeartPulse,
  Home,
  Images,
  Lock,
  LogOut,
  Menu,
  Network,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TreePine,
  Users,
  X,
} from "lucide-react";
import { signOut } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getMe, listRequests } from "@/lib/clan/api";
import { ClanContext, useClan, type ClanContextValue } from "@/lib/clan/context";
import { generationCount } from "@/lib/clan/dates";
import { CLAN_NAME, fullName } from "@/lib/clan/format";
import { useLibrary, usePortal } from "@/lib/clan/hooks";
import { formatBytes } from "@/lib/clan/upload";
import type { Membership } from "@/lib/clan/types";
import { Avatar, cn, useMounted } from "./ui";

export { useClan };

/** Free Vercel Blob allowance — the bar in the sidebar measures against it. */
const STORAGE_QUOTA = 1024 ** 3;

type NavItem = { to: string; label: string; icon: typeof Home; exact?: boolean; locked?: boolean };

const MAIN_NAV: NavItem[] = [
  { to: "/", label: "Нүүр", icon: Home, exact: true },
  { to: "/memories", label: "Дурсамжийн сан", icon: Images },
  { to: "/tree", label: "Угийн мод", icon: Network },
  { to: "/calendar", label: "Гэр бүлийн хуанли", icon: CalendarDays },
  { to: "/documents", label: "Чухал баримтууд", icon: FileText },
  { to: "/health", label: "Эрүүл мэнд", icon: HeartPulse, locked: true },
  { to: "/wisdom", label: "Гэр бүлийн ухаан", icon: Sparkles },
  { to: "/kin", label: "Хамаатан тооцоолох", icon: Users },
];

const TITLES: [string, string][] = [
  ["/memories/new", "Дурсамж нэмэх"],
  ["/memories", "Дурсамжийн сан"],
  ["/tree", "Угийн мод"],
  ["/calendar", "Гэр бүлийн хуанли"],
  ["/documents", "Чухал баримтууд"],
  ["/health", "Эрүүл мэнд"],
  ["/wisdom", "Гэр бүлийн ухаан"],
  ["/storage", "Хадгалалтын төлөв"],
  ["/kin", "Хамаатан тооцоолох"],
  ["/people", "Гишүүн"],
  ["/admin", "Удирдлага"],
  ["/login", "Нэвтрэх"],
  ["/join", "Удам холбох"],
];

function titleOf(pathname: string) {
  if (pathname === "/") return "Нүүр";
  return TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? "";
}

function isActive(pathname: string, item: { to: string; exact?: boolean }) {
  return item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

const ROLE_TEXT: Record<string, string> = {
  admin: "Сангийн зохицуулагч",
  member: "Гэр бүлийн гишүүн",
  pending: "Хүсэлт хүлээгдэж байна",
  rejected: "Зочин",
};

export function Shell({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const [mounted, setMounted] = useState(false);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || isPending) return;
    if (!user) {
      setMembership(null);
      setReady(true);
      return;
    }
    let cancel = false;
    setReady(false);
    getMe()
      .then((row) => {
        if (!cancel) setMembership(row);
      })
      .catch(() => {
        if (!cancel) setMembership(null);
      })
      .finally(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [mounted, isPending, user?.id, tick]);

  const value = useMemo<ClanContextValue>(
    () => ({
      authPending: isPending,
      membership,
      ready: isPending ? false : ready,
      refresh: () => setTick((n) => n + 1),
    }),
    [isPending, membership, ready],
  );

  return (
    <ClanContext.Provider value={value}>
      <Frame mounted={mounted}>{children}</Frame>
    </ClanContext.Provider>
  );
}

function Frame({ children, mounted }: { children: ReactNode; mounted: boolean }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user } = useCurrentUserState();
  const { membership, ready } = useClan();
  const [moreOpen, setMoreOpen] = useState(false);
  const formRoute = pathname === "/memories/new" || /^\/memories\/\d+\/edit$/.test(pathname);
  const detailRoute = /^\/memories\/\d+$/.test(pathname);

  useEffect(() => setMoreOpen(false), [pathname]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_1fr]">
      <Sidebar pathname={pathname} />
      <div className="flex min-w-0 flex-col">
        <TopBar pathname={pathname} hideOnMobile={formRoute || detailRoute} />
        {mounted && user && ready && membership?.status === "pending" ? (
          <p className="border-b border-line bg-sand px-4 py-2.5 text-center text-sm">
            Гишүүнчлэлийн хүсэлт хүлээгдэж байна. Админ баталгаажуулсны дараа дурсамжийн сан нээгдэнэ.
          </p>
        ) : null}
        {mounted && user && ready && !membership ? (
          <p className="border-b border-line bg-sand px-4 py-2.5 text-center text-sm">
            Та зочин байна.{" "}
            <Link to="/join" className="font-semibold text-accent underline-offset-4 hover:underline">
              Удам холбох хүсэлт илгээх
            </Link>
          </p>
        ) : null}
        <main
          id="content"
          className={cn(
            "mx-auto w-full max-w-[76rem] flex-1 px-4 pt-5 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12",
            formRoute ? "pb-36" : "pb-28",
          )}
        >
          {children}
        </main>
      </div>
      {formRoute ? null : <BottomNav pathname={pathname} onMore={() => setMoreOpen(true)} />}
      {moreOpen ? <MoreSheet pathname={pathname} onClose={() => setMoreOpen(false)} /> : null}
    </div>
  );
}

function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[10px] bg-accent text-accent-fg"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <TreePine size={size * 0.5} strokeWidth={1.75} />
    </span>
  );
}

function useClanStats() {
  const portal = usePortal();
  const people = portal.data?.people ?? [];
  return { members: people.length, generations: generationCount(people).count };
}

function Sidebar({ pathname }: { pathname: string }) {
  const { members, generations } = useClanStats();
  const library = useLibrary();
  const { membership } = useClan();
  const editor = membership?.status === "member" || membership?.status === "admin";
  const albums = useMemo(() => {
    const counts = new Map<string, number>();
    for (const memory of library.data?.memories ?? []) {
      if (memory.album) counts.set(memory.album, (counts.get(memory.album) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [library.data]);

  return (
    <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto border-r border-line bg-side px-4 py-5 lg:flex">
      <Link to="/" className="flex items-center gap-3 px-1">
        <BrandMark />
        <span className="font-display text-[15px] leading-tight">
          Гэр бүлийн
          <br />
          мөнхийн сан
        </span>
      </Link>

      <Link to="/tree" className="flex items-center gap-3 rounded-lg bg-sand px-3 py-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-md bg-card font-display text-sm">{CLAN_NAME.charAt(0)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{CLAN_NAME}</span>
          <span className="block text-xs text-muted">
            {members} гишүүн · {generations} үе
          </span>
        </span>
        <ChevronsUpDown size={14} className="text-muted" aria-hidden />
      </Link>

      <nav aria-label="Үндсэн цэс" className="grid gap-0.5">
        {MAIN_NAV.map((item) => (
          <NavLink key={item.to} item={item} active={isActive(pathname, item)} />
        ))}
        {editor ? (
          <NavLink
            item={{ to: "/admin", label: membership?.status === "admin" ? "Удирдлага" : "Хүн нэмэх", icon: ShieldCheck }}
            active={pathname === "/admin"}
          />
        ) : null}
      </nav>

      <div className="grid gap-1.5 px-1">
        <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Бидний өв</p>
        {(albums.length ? albums.map(([name]) => name) : ["Жор, уламжлал", "Гэр бүлийн үнэт зүйлс"]).map((name) => (
          <Link
            key={name}
            to="/memories"
            search={{ album: name }}
            className="flex items-center gap-2 py-1 text-[13px] text-ink/80 hover:text-ink"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden />
            {name}
          </Link>
        ))}
      </div>

      <div className="mt-auto grid gap-3">
        {library.data?.allowed ? <StorageCard bytes={library.data.storageBytes} /> : null}
        <UserRow />
      </div>
    </aside>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
        active ? "bg-accent-soft font-semibold text-accent" : "text-ink/75 hover:bg-paper-2 hover:text-ink",
      )}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.locked ? <Lock size={13} className="text-muted" aria-label="Хаалттай" /> : null}
    </Link>
  );
}

function StorageCard({ bytes }: { bytes: number }) {
  const percent = Math.min(100, (bytes / STORAGE_QUOTA) * 100);
  return (
    <Link to="/storage" className="grid gap-2 rounded-lg border border-line bg-card p-3">
      <span className="flex items-center gap-2 text-[13px] font-semibold">
        <Archive size={15} aria-hidden /> Хадгалалтын төлөв
      </span>
      <span className="text-xs text-muted">
        {formatBytes(bytes)} / {formatBytes(STORAGE_QUOTA)}
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-paper-2">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(2, percent)}%` }} />
      </span>
      <span className="text-[11px] leading-snug text-muted">Эх файлууд Vercel Blob санд хадгалагдана.</span>
    </Link>
  );
}

function useDisplayName() {
  const { user } = useCurrentUserState();
  const { membership } = useClan();
  const portal = usePortal();
  const person = membership?.personId ? portal.data?.people.find((p) => p.id === membership.personId) : undefined;
  return person ? fullName(person) : (user?.displayName ?? membership?.name ?? user?.primaryEmail ?? "");
}

function UserRow() {
  const { user, isPending } = useCurrentUserState();
  const { membership } = useClan();
  const name = useDisplayName();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useMounted();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (!mounted || isPending) return <div className="skeleton h-12 rounded-lg" />;
  if (!user) {
    return (
      <Link to="/login" className="btn btn-primary w-full">
        Нэвтрэх
      </Link>
    );
  }
  return (
    <div ref={ref} className="relative flex items-center gap-3 border-t border-line px-1 pt-3">
      <Avatar name={name} src={user.profileImageUrl} size={34} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        <span className="block truncate text-xs text-muted">{ROLE_TEXT[membership?.status ?? "rejected"]}</span>
      </span>
      <button
        type="button"
        className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-paper-2"
        aria-label="Тохиргоо"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Settings size={16} aria-hidden />
      </button>
      {open ? (
        <div className="card absolute right-0 bottom-12 z-30 grid w-48 gap-1 p-1.5">
          {membership?.personId ? (
            <Link
              to="/people/$personId"
              params={{ personId: String(membership.personId) }}
              className="rounded-md px-3 py-2 text-sm hover:bg-paper"
            >
              Миний хуудас
            </Link>
          ) : null}
          <button
            type="button"
            disabled={busy}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-danger hover:bg-paper"
            onClick={() => {
              setBusy(true);
              void signOut().catch(() => setBusy(false));
            }}
          >
            <LogOut size={15} aria-hidden /> {busy ? "Гарч байна…" : "Гарах"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function usePendingRequests() {
  const { membership } = useClan();
  const admin = membership?.status === "admin";
  const query = useQuery({ queryKey: ["requests"], queryFn: () => listRequests(), enabled: admin, staleTime: 60_000 });
  return admin ? (query.data ?? []).filter((row) => row.status === "pending").length : 0;
}

function TopBar({ pathname, hideOnMobile }: { pathname: string; hideOnMobile: boolean }) {
  const { user, isPending } = useCurrentUserState();
  const { membership } = useClan();
  const pending = usePendingRequests();
  const editor = membership?.status === "member" || membership?.status === "admin";
  const name = useDisplayName();
  const mounted = useMounted();

  return (
    <header
      className={cn(
        "sticky top-0 z-20 border-b border-line bg-card/92 backdrop-blur",
        hideOnMobile ? "hidden lg:block" : "",
      )}
    >
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 lg:hidden">
          <BrandMark size={30} />
          <span className="font-display text-base">{CLAN_NAME}</span>
        </Link>
        <nav aria-label="Байршил" className="hidden items-center gap-2 text-[13px] lg:flex">
          <span className="text-muted">{CLAN_NAME}</span>
          <span className="text-faint">/</span>
          <span className="font-semibold">{titleOf(pathname)}</span>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-accent xl:flex">
            <Lock size={13} aria-hidden /> Гэр бүлийн хувийн орон зай
          </span>
          <Link
            to="/memories"
            search={{ focus: "1" }}
            className="grid h-9 w-9 place-items-center rounded-md text-ink/80 hover:bg-paper-2"
            aria-label="Хайх"
          >
            <Search size={18} aria-hidden />
          </Link>
          <Link
            to="/admin"
            search={{ person: "" }}
            className="relative grid h-9 w-9 place-items-center rounded-md text-ink/80 hover:bg-paper-2"
            aria-label={pending ? `${pending} шинэ хүсэлт` : "Мэдэгдэл"}
          >
            <Bell size={18} aria-hidden />
            {pending ? <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-danger" /> : null}
          </Link>
          {!mounted || isPending ? (
            <div className="skeleton h-9 w-24 rounded-md" />
          ) : editor ? (
            <Link to="/memories/new" className="btn btn-primary hidden sm:inline-flex">
              <Plus size={16} aria-hidden /> Дурсамж нэмэх
            </Link>
          ) : !user ? (
            <Link to="/login" className="btn btn-primary">
              Нэвтрэх
            </Link>
          ) : null}
          {mounted && user ? (
            <span className="lg:hidden">
              <Avatar name={name} src={user.profileImageUrl} size={30} />
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}

const BOTTOM: { to: string; label: string; icon: typeof Home; exact?: boolean }[] = [
  { to: "/", label: "Нүүр", icon: Home, exact: true },
  { to: "/memories", label: "Дурсамж", icon: Images },
];

function BottomNav({ pathname, onMore }: { pathname: string; onMore: () => void }) {
  const treeActive = isActive(pathname, { to: "/tree" });
  return (
    <nav
      aria-label="Доод цэс"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/96 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5 pb-1.5">
        {BOTTOM.map((item) => (
          <BottomItem key={item.to} to={item.to} label={item.label} icon={item.icon} active={isActive(pathname, item)} />
        ))}
        <Link to="/memories/new" className="grid justify-items-center gap-1 text-[11px] font-medium text-accent">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-fg shadow-md">
            <Plus size={22} aria-hidden />
          </span>
          Нэмэх
        </Link>
        <BottomItem to="/tree" label="Угийн мод" icon={Network} active={treeActive} />
        <button type="button" onClick={onMore} className="grid justify-items-center gap-1 py-1 text-[11px] text-muted">
          <Menu size={21} strokeWidth={1.75} aria-hidden />
          Бусад
        </button>
      </div>
    </nav>
  );
}

function BottomItem({ to, label, icon: Icon, active }: { to: string; label: string; icon: typeof Home; active: boolean }) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn("grid justify-items-center gap-1 py-1 text-[11px]", active ? "font-semibold text-accent" : "text-muted")}
    >
      <span className={cn("grid h-7 w-12 place-items-center rounded-full", active ? "bg-accent-soft" : "")}>
        <Icon size={20} strokeWidth={1.75} aria-hidden />
      </span>
      {label}
    </Link>
  );
}

function MoreSheet({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const { membership } = useClan();
  const editor = membership?.status === "member" || membership?.status === "admin";
  const items = MAIN_NAV.filter((item) => !["/", "/memories", "/tree"].includes(item.to));
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Бусад цэс">
      <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Хаах" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 grid gap-3 rounded-t-2xl bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg">Бусад</p>
          <button type="button" className="grid h-9 w-9 place-items-center rounded-md hover:bg-paper" onClick={onClose} aria-label="Хаах">
            <X size={18} aria-hidden />
          </button>
        </div>
        <nav className="grid gap-0.5">
          {items.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(pathname, item)} />
          ))}
          {editor ? (
            <NavLink
              item={{ to: "/admin", label: membership?.status === "admin" ? "Удирдлага" : "Хүн нэмэх", icon: ShieldCheck }}
              active={pathname === "/admin"}
            />
          ) : null}
        </nav>
        <UserRow />
      </div>
    </div>
  );
}
