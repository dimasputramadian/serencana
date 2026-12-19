import Link from "next/link";
import {requireAccount} from "@/features/auth/server";
import {getRequestLocale} from "@/lib/i18n/server";
import {t as common} from "@/lib/i18n/messages";
import {words} from "@/features/workspaces/model";
import {Action,Connection,panel} from "@/features/workspaces/forms";

export const metadata={referrer:"no-referrer",robots:{index:false,follow:false}} as const;
export default async function Page({params}:{params:Promise<{token:string}>}){
  const {token}=await params;
  const locale=await getRequestLocale();
  const t=words(locale);
  if(!/^[a-f0-9]{64}$/.test(token)) return <main className="p-6"><p role="alert">{t("invalid")}</p><Link href="/dashboard">{common(locale,"dashboard")}</Link></main>;
  const {user}=await requireAccount("/join/"+token);
  return <main className="mx-auto max-w-lg px-4 py-16">
    <section className={panel}>
      <h1 className="font-serif text-3xl">{t("newInvite")}</h1>
      <p className="break-all">{user.email}</p><Connection/>
      <Action op="join" actor={user.id}><input type="hidden" name="token" value={token}/></Action>
      <Link href="/dashboard">{common(locale,"dashboard")}</Link>
    </section>
  </main>;
}
