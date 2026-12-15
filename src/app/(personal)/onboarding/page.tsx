import { redirect } from "next/navigation";
import { requireAccount } from "@/features/auth/server";
import { OnboardingForm } from "@/features/auth/onboarding-form";
import { onboardingSteps, type OnboardingStep } from "@/features/auth/onboarding-steps";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
import { safeNext } from "@/features/auth/validation";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { profile, preferences } = await requireAccount("/onboarding");
  if (profile.onboarding_completed_at) redirect("/dashboard");
  const locale = await getRequestLocale();
  const step = onboardingSteps.includes(preferences?.onboarding_step as OnboardingStep) ? preferences!.onboarding_step as OnboardingStep : "welcome";
  const destination = safeNext((await searchParams).next);
  const nextPath = destination === "/onboarding" || destination.startsWith("/onboarding?") ? "/dashboard" : destination;
  return <main className="max-w-xl"><h1 className="mt-3 font-serif text-4xl">{t(locale,"welcome")}</h1><p className="mt-3 text-secondary-foreground">{t(locale,"onboardingIntro")}</p><OnboardingForm initialStep={step} name={profile.full_name} initialLocale={preferences?.locale === "en" ? "en" : "id"} initialTheme={preferences?.theme === "light" || preferences?.theme === "dark" ? preferences.theme : "system"} hasAvatar={!!profile.avatar_path} nextPath={nextPath} /></main>;
}
