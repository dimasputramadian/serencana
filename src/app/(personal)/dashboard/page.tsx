import Link from "next/link";
import { requireAccount } from "@/features/auth/server";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page() {
  const { user, profile } = await requireAccount("/dashboard");
  const locale = await getRequestLocale();
  return <main><h1 className="font-serif text-4xl">{t(locale,"greeting")}, {profile.full_name || t(locale,"friend")}.</h1><p className="mt-3 text-secondary-foreground">{user.email}</p>{!profile.onboarding_completed_at && <p className="mt-6 rounded border border-border p-4">{t(locale,"onboardingIncomplete")} <Link className="text-primary" href="/onboarding">{t(locale,"finishNow")}</Link></p>}<section className="mt-10 rounded border border-border bg-surface p-6"><h2 className="font-serif text-2xl">{t(locale,"workspaceUnavailable")}</h2><p className="mt-2 text-secondary-foreground">{t(locale,"workspacePhase")}</p></section></main>;
}
