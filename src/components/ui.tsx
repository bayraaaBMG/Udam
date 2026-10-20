import type { ButtonHTMLAttributes, ReactNode } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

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

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

export function PageHeader({ kicker, title, lede }: { kicker?: string; title: string; lede?: string }) {
  return (
    <header className="mb-8 grid max-w-3xl gap-3">
      {kicker ? <p className="text-sm font-medium text-accent">{kicker}</p> : null}
      <h1 className="font-display text-3xl leading-tight sm:text-5xl">{title}</h1>
      {lede ? <p className="text-lg leading-relaxed text-muted">{lede}</p> : null}
    </header>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="max-w-3xl border-l-2 border-accent pl-4 text-muted">{children}</p>;
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-danger">
      {children}
    </p>
  );
}
