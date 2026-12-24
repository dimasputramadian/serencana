"use client";
import {useState,useSyncExternalStore,type ReactNode,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {useI18n} from "@/lib/i18n/context";
import {mutate} from "./actions";
import {icons,templates,words,type Operation,type Space} from "./model";

function subscribe(change:()=>void){
  window.addEventListener("online",change);
  window.addEventListener("offline",change);
  return ()=>{window.removeEventListener("online",change);window.removeEventListener("offline",change);};
}
export function useOnline(){return useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);}
export const panel="grid min-w-0 gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6";
export const field="block w-full min-w-0 rounded-md border border-control-border bg-surface px-3 py-2 text-base min-h-11";
export type Context={actor:string; space?:Space};
export function Action({actor,space,op,target,children,confirm}:Context & {
  op:Operation;target?:string;children?:ReactNode;confirm?:string
}){
  const t=words(useI18n().locale);
  const router=useRouter();
  const online=useOnline();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [link,setLink]=useState("");
  const [roomCode,setRoomCode]=useState("");
  const [copy,setCopy]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||!online||(confirm&&!window.confirm(confirm+"\n"+t("check")))) return;
    const form=new FormData(e.currentTarget);
    form.set("actor",actor);
    if(space){form.set("workspace",space.id);form.set("version",String(space.version));}
    if(target) form.set("target",target);
    setBusy(true);setMessage("");setLink("");setRoomCode("");setCopy("");
    try{
      const result=await mutate(op,form);
      if(result.error){setMessage(t(result.error));return;}
      if(op==="join"||op==="create"){router.replace("/w/"+result.value);return;}
      if(op==="leave"||op==="delete"){router.replace("/dashboard");return;}
      if(op==="invite"){
        setLink(location.origin+"/join/"+result.value);
        setRoomCode(result.roomCode?.match(/.{4}/g)?.join("-")??"");
      }
      else setMessage(t("saved"));
      router.refresh();
    }catch{setMessage(t("failed"));}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="grid min-w-0 gap-3 text-sm">
    <fieldset disabled={busy||!online} className="grid min-w-0 gap-3">
      {children}
      <Button type="submit" className="w-fit max-w-full whitespace-normal" variant={["remove","delete","leave","revoke"].includes(op)?"destructive":confirm?"secondary":"primary"}>{busy?"…":t(op)}</Button>
    </fieldset>
    {message&&<p role="status" className={message===t("saved")?"text-success":"text-danger"}>{message}</p>}
    {link&&<div className="grid gap-2"><label>{t("once")}<Input readOnly value={link} onFocus={e=>e.target.select()}/></label>
      <Button type="button" variant="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopy(t("copied"));}catch{setCopy(t("manual"));}}}>{t("copy")}</Button>
      {roomCode&&<label>{t("roomCode")}<Input className="font-mono" readOnly value={roomCode} onFocus={e=>e.target.select()}/></label>}
      <span role="status">{copy}</span></div>}
  </form>;
}
export function Editor({actor,space}:Context){
  const t=words(useI18n().locale);
  const [template,setTemplate]=useState(space?.template_key??"general");
  const [modules,setModules]=useState<string[]>(space?.planned_modules??templates[template]);
  return <Action actor={actor} space={space} op={space?"edit":"create"}>
    <label>{t("name")}<Input name="name" required maxLength={100} defaultValue={space?.name}/></label>
    <label>{t("desc")}<textarea className={field} name="description" maxLength={500} defaultValue={space?.description??""}/></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>{t("template")}<select className={field} name="template" value={template} onChange={e=>{
        const key=e.target.value as keyof typeof templates;
        setTemplate(key);setModules(templates[key]);
      }}>{(Object.keys(templates) as (keyof typeof templates)[]).map(k=><option key={k} value={k}>{t(k)}</option>)}</select></label>
      <label>{t("icon")}<select className={field} name="icon" defaultValue={space?.icon}>{(Object.keys(icons) as (keyof typeof icons)[]).map(k=><option key={k} value={k}>{icons[k]} {t(k)}</option>)}</select></label>
    </div>
    <fieldset><legend className="font-semibold">{t("modules")}</legend><p className="text-secondary-foreground">{t("budgetNeedsFinance")}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3">{templates.hiking.map(k=><label key={k} className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="modules" value={k} checked={modules.includes(k)} onChange={e=>{
          const next=new Set(modules);
          if(e.target.checked){next.add(k);if(k==="budget") next.add("finance");}
          else{next.delete(k);if(k==="finance") next.delete("budget");}
          setModules([...next]);
        }}/>{t(k)}</label>)}</div>
    </fieldset>
  </Action>;
}
export function Connection(){
  const t=words(useI18n().locale);
  return useOnline()?null:<p role="alert" className="p-3 text-warning">{t("offline")}</p>;
}
export function Failure({denied=false}:{denied?:boolean}){
  const t=words(useI18n().locale);
  return <div className={panel}><p role="alert">{t(denied?"denied":"failed")}</p><Button onClick={()=>location.reload()}>{t("retry")}</Button></div>;
}
