import { requireAccount } from "@/features/auth/server";
import { PreferencesForm } from "@/features/auth/action-form";
import Link from "next/link";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page() {
  const { preferences } = await requireAccount("/settings");
  const locale = await getRequestLocale();
  return <main className="max-w-xl"><h1 className="font-serif text-4xl">{t(locale,"settings")}</h1><p className="mt-3 text-secondary-foreground">{t(locale,"preferencesIntro")}</p><div className="mt-8"><PreferencesForm locale={preferences?.locale || "id"} theme={preferences?.theme || "system"} timezone={preferences?.timezone || "Asia/Jakarta"} /></div><div className="mt-8 flex gap-5 text-primary"><Link href="/settings/account">{t(locale,"accountData")}</Link><Link href="/settings/security">{t(locale,"security")}</Link></div></main>;
}
