import Link from "next/link";
import { requireAccount } from "@/features/auth/server";
import { PasswordForm } from "@/features/auth/password-form";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page() {
  await requireAccount("/settings/security");
  const locale = await getRequestLocale();
  return <main><Link href="/settings" className="text-sm text-primary">← {t(locale,"settings")}</Link><h1 className="mt-4 font-serif text-4xl">{t(locale,"security")}</h1><p className="mt-3 text-secondary-foreground">{t(locale,"securityIntro")}</p><PasswordForm /></main>;
}
