"use client";
import Link from "next/link";
import {useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {useI18n} from "@/lib/i18n/context";
import {LocaleSwitcher} from "@/components/ui/locale-switcher";
import {Button} from "@/components/ui/button";
import {Connection,field} from "./forms";
import {WorkspaceSync} from "../sync/provider";
import {words,icons,type Space} from "./model";

export function Shell({spaces,space,section,actor,children,enabled,logistics,finance,productivity}:{
  spaces:Space[];space:Space;section:"overview"|"members"|"settings"|"boards"|"logistics"|"finance"|"budget"|"calendar"|"notes"|"files";productivity:string[];finance:boolean;logistics:boolean;actor:string;children:ReactNode;enabled:boolean
}){
  const {locale,t:common}=useI18n();
  const t=words(locale);
  const router=useRouter();
  const [closed,setClosed]=useState(false);
  const [mobile,setMobile]=useState(false);
  const base="/w/"+space.id;
  const storageKey="serencana:sidebar:"+actor;
  return <div className="min-h-screen [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
      <Link href="/dashboard" className="font-serif text-xl font-bold">serencana<span className="text-primary">.</span></Link>
      <LocaleSwitcher/>
      <Button className="lg:hidden" variant="secondary" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>☰ {t("nav")}</Button>
    </header>
    <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
      <aside ref={node=>{if(node){try{setClosed(localStorage.getItem(storageKey)==="1");}catch{ /* Optional preference */ }}}}
        className={(mobile?"block":"hidden")+" border-border bg-surface p-3 lg:block lg:min-h-[90vh] lg:shrink-0 lg:border-r "+(closed?"lg:w-20":"lg:w-64")}>
        <Button className="hidden lg:inline-flex" aria-label={t("nav")} aria-expanded={!closed} variant="ghost" onClick={()=>{
          setClosed(!closed);try{localStorage.setItem(storageKey,closed?"0":"1");}catch{ /* Optional preference */ }
        }}>☰</Button>
        <label className={"my-4 block text-sm text-secondary-foreground "+(closed?"lg:hidden":"")}>{t("switcher")}
          <select className={field} value={space.id} onChange={e=>router.push("/w/"+e.target.value)}>
            {spaces.map(w=><option key={w.id} value={w.id}>{w.name}{w.archived_at?" · "+t("archived"):""}</option>)}
          </select>
        </label>
        <nav aria-label={t("nav")} className="grid gap-1">
          {(["overview","boards","members","settings","logistics","finance","budget","calendar","notes","files"] as const).map((key,i)=>(enabled||key!=="boards")&&(logistics||key!=="logistics")&&(finance||key!=="finance")&&(!["budget","calendar","notes","files"].includes(key)||productivity.includes(key))&&<Link key={key} title={t(key)} aria-label={t(key)}
            aria-current={section===key?"page":undefined} href={base+(i?"/"+key:"")}
            className="flex min-h-11 items-center gap-3 rounded-md px-3 hover:bg-surface-raised aria-[current]:bg-surface-raised aria-[current]:text-primary">
            <span aria-hidden>{["◫","▥","♙","⚙","✓","Rp","⊞","▦","▤","▱"][i]}</span><span className={closed?"lg:hidden":""}>{t(key)}</span></Link>)}
          <Link href="/dashboard" className="mt-4 border-t border-border p-3" aria-label={common("dashboard")}>← <span className={closed?"lg:hidden":""}>{common("dashboard")}</span></Link>
        </nav>
      </aside>
      <main className="grid min-w-0 flex-1 content-start gap-5 p-4 sm:p-7">
        <WorkspaceSync actor={actor} ws={space.id}>
        <Connection/>
        <p className="text-sm text-primary">{t("list")} / {t(section)}</p>
        <h1 className="text-3xl font-semibold"><span className="text-primary">{icons[space.icon]}</span> {space.name}</h1>
        {space.archived_at&&<p className="text-warning">{t("archived")}</p>}
        {children}
        </WorkspaceSync>
      </main>
    </div>
  </div>;
}
