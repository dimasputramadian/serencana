import Link from "next/link";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const locale = await getRequestLocale();
  const { error } = await searchParams;
  return <main className="mx-auto max-w-md px-5 py-20"><h1 className="font-serif text-4xl">{t(locale,"verifyEmail")}</h1>{error && <p role="alert" className="mt-5 rounded border border-border p-3 text-danger">{t(locale,"invalidLink")}</p>}<p className="mt-5">{t(locale,"verifyInstructions")}</p><Link href="/login" className="mt-5 inline-block text-primary">{t(locale,"backLogin")}</Link></main>;
}
