import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createContext, useContext } from "react";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getMe } from "@/lib/clan/api";
import type { Membership } from "@/lib/clan/types";
import { cn } from "./ui";

type ClanContextValue = {
  authPending: boolean;
  membership: Membership | null;
  ready: boolean;
  refresh: () => void;
};

const ClanContext = createContext<ClanContextValue | null>(null);

export function useClan() {
  const value = useContext(ClanContext);
  if (!value) throw new Error("useClan outside provider");
  return value;
}

const LINKS = [
  { to: "/", label: "Нүүр", exact: true },
  { to: "/tree", label: "Ургийн мод", exact: false },
  { to: "/kin", label: "Хамаарал", exact: false },
  { to: "/heritage", label: "Түүх", exact: false },
  { to: "/news", label: "Мэдээ", exact: false },
  { to: "/calendar", label: "Хуанли", exact: false },
  { to: "/gallery", label: "Цомог", exact: false },
  { to: "/members", label: "Гишүүд", exact: false },
] as const;

function AuthSlot() {
  const { isPending } = useCurrentUserState();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || isPending) return <div className="skeleton h-10 w-28 rounded-sm" />;
  return (
    <>
      <SignedOut>
        <Link to="/login" className="btn btn-primary">
          Нэвтрэх
        </Link>
      </SignedOut>
      <SignedIn>
        <UserButton />
      </SignedIn>
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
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
      <div className="flex min-h-screen flex-col">
        <header className="border-b border-line bg-paper">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link to="/" className="font-display text-2xl leading-none">
              Хуурч
            </Link>
            <AuthSlot />
          </div>
          <nav className="nav-scroll mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-2" aria-label="Үндсэн цэс">
            {LINKS.map((link) => {
              const active = link.exact ? pathname === link.to : pathname === link.to || pathname.startsWith(`${link.to}/`);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 px-3 py-3 text-base",
                    active ? "border-b-2 border-accent font-medium text-ink" : "text-muted",
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            {membership?.status === "admin" || membership?.status === "member" ? (
              <Link
                to="/admin"
                search={{ person: "" }}
                aria-current={pathname === "/admin" ? "page" : undefined}
                className={cn(
                  "shrink-0 px-3 py-3 text-base",
                  pathname === "/admin" ? "border-b-2 border-accent font-medium" : "text-muted",
                )}
              >
                {membership.status === "admin" ? "Удирдлага" : "Нэмэх"}
              </Link>
            ) : null}
          </nav>
        </header>
        {mounted && user && ready && membership?.status === "pending" ? (
          <p className="bg-paper-2 px-4 py-3 text-center">
            Гишүүнчлэлийн хүсэлт хүлээгдэж байна. Админ баталгаажуулсны дараа дотоод мэдээлэл нээгдэнэ.
          </p>
        ) : null}
        {mounted && user && ready && !membership ? (
          <p className="bg-paper-2 px-4 py-3 text-center">
            Та зочин байна.{" "}
            <Link to="/join" className="text-accent underline-offset-4 hover:underline">
              Удам холбох хүсэлт илгээх
            </Link>
          </p>
        ) : null}
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted sm:flex-row sm:justify-between">
            <p>Хуурч овгийн цахим сан</p>
            <p>Утас, хаяг зөвхөн баталгаажсан гишүүдэд.</p>
          </div>
        </footer>
      </div>
    </ClanContext.Provider>
  );
}
