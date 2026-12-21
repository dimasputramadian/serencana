"use client";
import { useHydrated } from "@/lib/use-hydrated";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AvatarForm } from "./avatar-form";
import { advanceOnboarding } from "./onboarding-actions";
import { onboardingSteps, type OnboardingStep } from "./onboarding-steps";

export function OnboardingForm({ initialStep, name, initialLocale, initialTheme, hasAvatar, nextPath = "/dashboard" }: { initialStep: OnboardingStep; name: string; initialLocale: "id" | "en"; initialTheme: "light" | "dark" | "system"; hasAvatar: boolean; nextPath?: string }) {
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();
  const router = useRouter();
  const { setTheme } = useTheme();
  const { t } = useI18n();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      const result = await advanceOnboarding(step, form);
      if (result.error) { setError(result.error); return; }
      if (step === "appearance") setTheme(String(form.get("theme")));
      if (result.done) { router.replace(nextPath); router.refresh(); return; }
      if (result.next) { setStep(result.next); router.refresh(); }
    });
  }
  const index = onboardingSteps.indexOf(step);
  const labels = [t("welcome"), t("profile"), t("language"), t("appearance"), t("finishNow")];
  return <div className="mt-8"><ol aria-label={t("onboardingIntro")} className="mb-6 flex flex-wrap gap-2 text-xs text-secondary-foreground">{labels.map((label, i) => <li key={i} aria-current={i === index ? "step" : undefined} className={i === index ? "rounded bg-primary px-2 py-1 text-primary-foreground" : "rounded border border-border px-2 py-1"}>{i + 1}. {label}</li>)}</ol><form onSubmit={submit}><fieldset className="min-w-0 space-y-5" disabled={!hydrated || pending}>
    {step === "welcome" && <p>{t("onboardingIntro")}</p>}
    {step === "profile" && <label className="block">{t("displayName")}<Input name="fullName" defaultValue={name} required maxLength={120} className="mt-2" /></label>}
    {step === "language" && <label className="block">{t("language")}<select name="locale" defaultValue={initialLocale} className="mt-2 block w-full rounded border border-border bg-surface p-3"><option value="id">Bahasa Indonesia</option><option value="en">English</option></select></label>}
    {step === "appearance" && <label className="block">{t("appearance")}<select name="theme" defaultValue={initialTheme} className="mt-2 block w-full rounded border border-border bg-surface p-3"><option value="dark">{t("dark")}</option><option value="light">{t("light")}</option><option value="system">{t("system")}</option></select></label>}
    {step === "finish" && <p>{t("workspacePhase")}</p>}
    <Button type="submit" disabled={pending}>{pending ? t("saving") : step === "finish" && nextPath === "/dashboard" ? t("continueDashboard") : t("nextStep")}</Button>
    {error && <p role="alert" className="text-danger">{error}</p>}
  </fieldset></form>{step === "profile" && <AvatarForm hasAvatar={hasAvatar} />}</div>;
}
