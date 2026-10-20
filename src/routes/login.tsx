import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";
import { Alert, Field, PageHeader } from "@/components/ui";

// Google/X federate through the Grok broker, which only accepts Grok-hosted
// callbacks. Set VITE_SOCIAL_LOGIN=false when self-hosting (e.g. on Vercel).
const socialLogin = import.meta.env.VITE_SOCIAL_LOGIN !== "false";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Нууц үг хамгийн багадаа 8 тэмдэгт.");
      return;
    }
    setBusy(true);
    try {
      const result =
        mode === "up"
          ? await authClient.signUp.email({ email, password, name: name.trim() || email, callbackURL: "/" })
          : await authClient.signIn.email({ email, password, callbackURL: "/" });
      if (result.error) {
        setError(mn(result.error.message));
        return;
      }
      await router.invalidate();
      await router.navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? mn(err.message) : "Нэвтэрч чадсангүй.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-lg gap-6">
      <PageHeader
        title={mode === "in" ? "Нэвтрэх" : "Бүртгүүлэх"}
        lede={`${socialLogin ? "Google, X эсвэл и-мэйл." : "И-мэйл, нууц үгээр."} Утасны дугаараар нэвтрэхгүй. Нэвтэрсний дараа удам холбох хүсэлтээ илгээнэ.`}
      />
      {authEnabled ? (
        <>
          {socialLogin ? (
            <div className="grid gap-3">
              {GROK_PROVIDERS.map((provider) => (
                <button
                  key={provider.providerId}
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => signIn(provider.providerId, { callbackURL: "/" })}
                >
                  {provider.label}-ээр үргэлжлүүлэх
                </button>
              ))}
            </div>
          ) : null}
          <form onSubmit={submit} className="grid gap-4">
            {mode === "up" ? (
              <Field label="Нэр">
                <input className="control" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
              </Field>
            ) : null}
            <Field label="И-мэйл">
              <input className="control" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            </Field>
            <Field label="Нууц үг">
              <input className="control" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "up" ? "new-password" : "current-password"} />
            </Field>
            {error ? <Alert>{error}</Alert> : null}
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "Түр хүлээнэ үү" : mode === "in" ? "Нэвтрэх" : "Бүртгүүлэх"}
            </button>
          </form>
          <button type="button" className="text-left text-accent underline-offset-4 hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
            {mode === "in" ? "Шинэ бүртгэл үүсгэх" : "Бүртгэлтэй бол нэвтрэх"}
          </button>
        </>
      ) : (
        <p className="text-muted">Нэвтрэлт хаалттай байна.</p>
      )}
      <Link to="/" className="text-muted underline-offset-4 hover:underline">
        Нүүр лүү
      </Link>
    </div>
  );
}

function mn(message: string | undefined) {
  if (!message) return "Нэвтэрч чадсангүй.";
  const lower = message.toLowerCase();
  if (lower.includes("invalid") || lower.includes("password")) return "И-мэйл эсвэл нууц үг буруу.";
  if (lower.includes("exist")) return "Энэ и-мэйл бүртгэлтэй байна.";
  return message;
}
