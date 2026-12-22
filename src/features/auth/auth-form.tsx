"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useHydrated } from "@/lib/use-hydrated";
import { useSearchParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { safeNext, registerSchema, loginSchema, email as emailSchema, password as passwordSchema } from "./validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetPassword } from "./recovery-actions";
import { AUTH_NEXT_COOKIE } from "./redirect";
import { getAccountLocalDb } from "@/lib/offline/db";
import { useI18n } from "@/lib/i18n/context";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";

type Mode = "login" | "register" | "forgot" | "reset";
export function AuthForm({ mode }: { mode: Mode }) {
  const hydrated = useHydrated();
  const passwordId = useId();
  const { t } = useI18n();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [visible, setVisible] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const supabase = createSupabaseBrowserClient();
  const requestedNext = params.get("next");
  const next = safeNext(requestedNext);

  function rememberNext() {
    if (!requestedNext || next === "/dashboard") return;
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${AUTH_NEXT_COOKIE}=${encodeURIComponent(next)}; Path=/; Max-Age=3600; SameSite=Lax${secure}`;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !supabase) return;
    setError(""); setSuccess("");
    const parsed = mode === "register" ? registerSchema.safeParse({ fullName, email, password, confirmPassword })
      : mode === "login" ? loginSchema.safeParse({ email, password })
      : mode === "forgot" ? emailSchema.safeParse(email) : passwordSchema.safeParse(password);
    if (!parsed.success) { setError(t("invalidInput")); return; }
    setBusy(true);
    try {
      if (mode === "register") {
        rememberNext();
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${location.origin}/auth/callback` } });
        if (error) throw error;
        if (data.session) {
          window.location.replace(`/auth/settle?next=${encodeURIComponent(next)}`);
          return;
        }
        setSuccess(t("registrationSent"));
      } else if (mode === "login") {
        const { data: { user: previousUser } } = await supabase.auth.getUser();
        if (previousUser && previousUser.email?.toLowerCase() !== email.toLowerCase()) {
          const db = getAccountLocalDb(previousUser.id);
          if (!db) { setError(t("storageUnavailable")); return; }
          const count = await db.outbox.count();
          if (count > 0 && !window.confirm(`${count} ${t("switchConfirm")}`)) return;
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        window.location.replace(`/auth/settle?next=${encodeURIComponent(next)}`);
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` });
        if (error) throw error;
        setSuccess(t("recoverySent"));
      } else {
        const form = new FormData(); form.set("password", password); form.set("token_hash", params.get("token_hash") || "");
        const result = await resetPassword(form);
        if (result.error) { setError(result.error); return; }
        setSuccess(result.success || t("recoveryChanged"));
      }
    } catch { setError(t("genericError")); }
    finally { setBusy(false); }
  }

  async function google() {
    if (!supabase || busy) return;
    setBusy(true); setError("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error) { setError(t("googleUnavailable")); setBusy(false); }
  }

  async function resend() {
    if (!supabase || busy || !email) return;
    setBusy(true); setError("");
    rememberNext();
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${location.origin}/auth/callback` } });
    if (error) setError(t("resendFailed"));
    else setSuccess(t("resendSent"));
    setBusy(false);
  }

  const titles = { login: t("login"), register: t("register"), forgot: t("forgot"), reset: t("reset") };
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12 text-foreground">
    <Link href="/" className="mb-10 font-serif text-2xl font-bold">serencana<span className="text-primary">.</span></Link>
    <h1 className="font-serif text-4xl">{titles[mode]}</h1>
    <p className="mt-2 text-secondary-foreground">{t("tagline")}</p>
    <LocaleSwitcher />
    {!supabase && <p role="alert" className="mt-5 rounded border border-border p-3">{t("authUnavailable")}</p>}
    {params.get("error") && <p role="alert" className="mt-5 text-danger">{t("invalidLink")}</p>}
    {error && <p role="alert" className="mt-5 text-danger">{error}</p>}
    {success && <p role="status" className="mt-5 text-sage">{success}</p>}
    <form onSubmit={submit} className="mt-8" aria-busy={busy || !hydrated}>
      <fieldset className="min-w-0 space-y-5" disabled={!hydrated || busy}>
      {mode === "register" && <label className="block text-sm">{t("fullName")}<Input className="mt-2" autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} required /></label>}
      {mode !== "reset" && <label className="block text-sm">{t("email")}<Input className="mt-2" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>}
      {mode !== "forgot" && (
        <div className="space-y-2">
          <label htmlFor={passwordId} className="text-sm">{t("password")}</label>
          <Input id={passwordId} type={visible ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} required />
          <Button type="button" variant="secondary" aria-controls={passwordId} onClick={() => setVisible(!visible)}>
            {visible ? t("hidePassword") : t("showPassword")}
          </Button>
        </div>
      )}
      {mode === "register" && <label className="block text-sm">{t("confirmPassword")}<Input className="mt-2" type={visible ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required /></label>}
      <Button type="submit" className="w-full" disabled={!supabase || busy}>{busy ? t("processing") : titles[mode]}</Button>
      </fieldset>
    </form>
    {mode === "login" && <><Button variant="secondary" className="mt-4 w-full" disabled={!hydrated || !supabase || busy} onClick={google}>{t("google")}</Button><Link className="mt-5 text-sm text-primary" href="/forgot-password">{t("forgotLink")}</Link><Link className="mt-3 text-sm text-primary" href={requestedNext?"/register?next="+encodeURIComponent(next):"/register"}>{t("registerLink")}</Link></>}
    {mode === "register" && <Link className="mt-5 text-sm text-primary" href={requestedNext?"/login?next="+encodeURIComponent(next):"/login"}>{t("loginLink")}</Link>}
    {mode === "register" && success && <Button variant="secondary" className="mt-4" disabled={busy} onClick={resend}>{t("resend")}</Button>}
    {(mode === "forgot" || mode === "reset") && <Link className="mt-5 text-sm text-primary" href="/login">{t("backLogin")}</Link>}
  </main>;
}
