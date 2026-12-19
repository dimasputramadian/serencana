import {getRequestLocale} from "@/lib/i18n/server";
import {words} from "./model";
export default async function Loading(){
  const t=words(await getRequestLocale());
  return <div role="status" className="mx-auto grid w-full max-w-5xl gap-5 p-6 motion-safe:animate-pulse">
    <span className="sr-only">{t("loading")}</span>
    <div className="h-10 w-2/5 rounded bg-surface-raised"/>
    <div className="h-36 rounded-xl bg-surface-raised"/>
    <div className="h-20 rounded-xl bg-surface-raised"/>
  </div>;
}
