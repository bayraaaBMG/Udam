import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useIsMember } from "@/lib/clan/hooks";
import { PageHeader } from "./ui";

/** Renders children only for approved members; otherwise explains the next step. */
export function MembersOnly({ title, children }: { title: string; children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const { member, ready } = useIsMember();
  if (isPending || (user && !ready)) return <div className="skeleton h-64 rounded-2xl" />;
  if (member) return <>{children}</>;
  return (
    <div className="grid max-w-xl gap-4">
      <PageHeader kicker="Гэр бүлийн хувийн орон зай" title={title} />
      <div className="card grid justify-items-start gap-3 p-6">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent">
          <Lock size={18} aria-hidden />
        </span>
        <p className="font-display text-xl">Зөвхөн баталгаажсан гишүүдэд</p>
        <p className="text-sm text-muted">
          {user
            ? "Удам холбох хүсэлтээ илгээж, админаар батлуулсны дараа энэ хэсэг нээгдэнэ."
            : "Нэвтэрч, гэр бүлийн гишүүнээр баталгаажсаны дараа энэ хэсэг нээгдэнэ."}
        </p>
        <Link to={user ? "/join" : "/login"} className="btn btn-primary">
          {user ? "Удам холбох хүсэлт" : "Нэвтрэх"}
        </Link>
      </div>
    </div>
  );
}
