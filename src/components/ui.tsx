import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Hourglass } from "lucide-react";

/** False during SSR and the first client render, so auth-dependent UI hydrates cleanly. */
export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values));
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  return <button className={cn("btn", `btn-${variant}`, className)} {...props} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function PageHeader({
  kicker,
  title,
  lede,
  actions,
}: {
  kicker?: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="grid max-w-3xl gap-2">
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">{title}</h1>
        {lede ? <p className="text-muted">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="max-w-3xl border-l-2 border-accent pl-4 text-sm text-muted">{children}</p>;
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-danger/8 px-3 py-2 text-sm text-danger">
      {children}
    </p>
  );
}

const TONES = ["#d9cbb0", "#c9d6c6", "#e4d3c3", "#cfd8d2", "#e8dcc4", "#d6cdbf"];

export function Avatar({
  name,
  seed,
  size = 36,
  src,
  className,
}: {
  name: string;
  seed?: number;
  size?: number;
  src?: string | null;
  className?: string;
}) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  const tone = TONES[Math.abs(seed ?? letter.charCodeAt(0)) % TONES.length];
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full font-display text-ink/80", className)}
      style={{ width: size, height: size, background: tone, fontSize: Math.max(11, size * 0.42) }}
    >
      {letter}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-accent" : "bg-line",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-5.5" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function Soon({ title, lede, children }: { title: string; lede: string; children?: ReactNode }) {
  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader kicker="Удахгүй" title={title} lede={lede} />
      <div className="card grid justify-items-start gap-3 p-6">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-accent-soft text-accent">
          <Hourglass size={20} aria-hidden />
        </span>
        <p className="font-display text-xl">Энэ хэсгийг бэлдэж байна</p>
        <p className="text-sm text-muted">
          Дараагийн шинэчлэлтэд нээгдэнэ. Одоохондоо дурсамжийн сан, угийн мод, хуанлиа ашиглаарай.
        </p>
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card grid justify-items-center gap-2 p-8 text-center">
      <p className="font-display text-lg">{title}</p>
      {children ? <div className="text-sm text-muted">{children}</div> : null}
    </div>
  );
}
