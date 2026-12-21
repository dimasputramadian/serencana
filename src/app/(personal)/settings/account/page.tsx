import {DeleteAccount} from "@/features/auth/delete-account";
import Link from "next/link";
import { requireAccount } from "@/features/auth/server";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page() {
  const { profile } = await requireAccount("/settings/account");
  const locale = await getRequestLocale();
  return <main className="max-w-xl"><Link href="/settings" className="text-sm text-primary">← {t(locale,"settings")}</Link><h1 className="mt-4 font-serif text-4xl">{t(locale,"accountData")}</h1><p className="mt-4 text-secondary-foreground">{t(locale,"email")}: {profile.email}</p><a className="mt-8 inline-block rounded bg-primary px-4 py-3 text-primary-foreground" href="/api/account/export" download="serencana-account.json">{t(locale,"exportData")}</a><DeleteAccount actor={profile.id}/></main>;
}
