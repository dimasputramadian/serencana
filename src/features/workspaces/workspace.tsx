import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {requireAccount} from "@/features/auth/server";
import {getRequestLocale} from "@/lib/i18n/server";
import {t as common} from "@/lib/i18n/messages";
import {Input} from "@/components/ui/input";
import {Action,Editor,Failure,panel,field} from "./forms";
import {Shell} from "./shell";
import {Feed} from "@/features/collaboration/feed";
import {FilesView,ProductivityView} from "../productivity/client";
import {Finance} from "../finance/client";
import {LogisticsView} from "../logistics/client";
import {Boards} from "@/features/boards/boards";
import {words,type Space,type Invite,type Member} from "./model";

export async function Workspace({id,section:path}:{id:string;section:string}){
  const [section,boardId,...rest]=path.split("/");
  if(!z.uuid().safeParse(id).success||rest.length||(boardId&&(section!=="boards"||!z.uuid().safeParse(boardId).success))
    ||(section!=="overview"&&section!=="members"&&section!=="settings"&&section!=="boards"&&section!=="logistics"&&section!=="finance"&&section!=="budget"&&section!=="calendar"&&section!=="notes"&&section!=="files")) notFound();
  const base="/w/"+id;
  const {supabase,user}=await requireAccount(base+(section==="overview"?"":"/"+path));
  const locale=await getRequestLocale();
  const t=words(locale);
  const [directory,roster,moduleState]=await Promise.all([
    supabase.from("workspaces").select("id,name,description,icon,template_key,version,archived_at,planned_modules").order("name"),
    supabase.rpc("workspace_roster",{p_workspace_id:id}),
    supabase.from("workspace_modules").select("module_key,is_enabled").eq("workspace_id",id).eq("is_enabled",true)
  ]);
  const spaces:Space[]=directory.data??[];
  const space=spaces.find(w=>w.id===id);
  const members:Member[]=roster.data??[];
  const me=members.find(m=>m.user_id===user.id);
  if(directory.error||roster.error||!space||!me) return <main className="mx-auto max-w-xl p-6">
    <Failure denied={!directory.error&&!roster.error}/><Link href="/dashboard">← {common(locale,"dashboard")}</Link></main>;
  const owner=me.role==="owner";
  const manage=owner||me.role==="admin";
  const ctx={space,actor:user.id};
  const links=manage&&section==="members"&&!space.archived_at?await supabase.from("workspace_invites")
    .select("id,role,expires_at,use_count,max_uses").eq("workspace_id",id).is("revoked_at",null)
    .gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}):null;
  const invites:Invite[]=(links?.data??[]).filter(i=>!i.max_uses||i.use_count<i.max_uses);
  const enabled=!!moduleState.data?.some(x=>x.module_key==="board");
 const logistics=!!moduleState.data?.some(x=>x.module_key==="logistics");
 const finance=!!moduleState.data?.some(x=>x.module_key==="finance");
 const productivity=(moduleState.data??[]).map(row=>row.module_key);
 const mode=section==="notes"||section==="calendar"||section==="budget"?section:null;
 const download=(section==="finance"&&finance)||(section==="logistics"&&logistics)||(mode&&productivity.includes(mode))?await supabase.rpc("workspace_download",{ws:id}):null;
 const files=section==="files"&&productivity.includes("files")?await supabase.from("workspace_documents").select("id,title,folder,author_id,object_name").eq("workspace_id",id).order("folder").order("created_at",{ascending:false}):null;
  return <Shell key={id+path} {...ctx} section={section} spaces={spaces} enabled={enabled} logistics={logistics} finance={finance} productivity={productivity}>
 {mode&&(download?.data?<ProductivityView actor={user.id} initial={download.data} mode={mode}/>:<Failure denied={!productivity.includes(mode)}/>)}
 {section==="files"&&(files?.data?<FilesView ws={id} member={me.id} role={me.role} archived={!!space.archived_at} initial={files.data}/>:<Failure denied={!productivity.includes("files")}/> )}
 {section==="finance"&&(download?.data?<Finance actor={user.id} initial={download.data}/>:<Failure denied={!finance}/> )}
 {section==="logistics"&&(download?.data?<LogisticsView actor={user.id} initial={download.data}/>:<Failure denied={!logistics}/> )}
    {moduleState.error?<Failure/>:section==="boards"&&<Boards {...ctx} supabase={supabase} boardId={boardId} members={members} enabled={enabled} role={me.role}/>}
    {section==="overview"&&<section className={panel}>
      <p className="text-sm text-secondary-foreground">{t(space.template_key)} · {t(me.role)}</p>
      {space.description&&<p className="whitespace-pre-wrap">{space.description}</p>}
      <Link className="border-t border-border pt-4 text-primary" href={base+"/members"}>{t("members")} ({members.length}) →</Link>
      <Feed workspace={id}/>
    </section>}
    {section==="members"&&<>
      {links&&<section className={panel}>
        <h2 className="text-xl font-semibold">{t("invites")}</h2>
        <Action {...ctx} op="invite">
          <div className="grid gap-3 sm:grid-cols-3">
            <label>{t("member")}<select className={field} name="role"><option value="member">{t("member")}</option><option value="viewer">{t("viewer")}</option></select></label>
            <label>{t("days")}<Input name="days" type="number" min={1} max={30} defaultValue={7} required/></label>
            <label>{t("uses")}<Input name="uses" type="number" min={1} max={100} defaultValue={1} required/></label>
          </div>
        </Action>
        {links.error?<Failure/>:!invites.length?<p>{t("noLinks")}</p>:invites.map(i=><div key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <span>{t(i.role)} · {i.use_count}/{i.max_uses??"∞"} · {new Date(i.expires_at).toLocaleString(locale,{timeZone:"UTC"})} UTC</span>
          <Action {...ctx} op="revoke" target={i.id} confirm={t("revoke")}/>
        </div>)}
      </section>}
      <section className={panel}><h2 className="text-xl font-semibold">{t("members")} ({members.length})</h2>
        {members.map(m=>{
          const name=m.full_name||t("member")+" · "+m.id.slice(0,8);
          const other=m.id!==me.id&&m.role!=="owner";
          return <article key={m.id+m.role} className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
            <div className="mr-auto self-center"><strong>{name}{m.id===me.id&&" · "+t("you")}</strong><p className="text-sm text-secondary-foreground">{t(m.role)}</p></div>
            {other&&owner&&<>
              <Action {...ctx} target={m.id} op="role" confirm={t("role")+" · "+name}>
                <select className={field} name="role" aria-label={t("role")+" · "+name} defaultValue={m.role}>
                  {(["admin","member","viewer"] as const).map(r=><option key={r} value={r}>{t(r)}</option>)}
                </select>
              </Action>
              <Action {...ctx} target={m.id} op="transfer" confirm={t("transfer")+" → "+name}/>
            </>}
            {other&&manage&&m.role!=="admin"&&<Action {...ctx} target={m.id} op="remove" confirm={t("remove")+" · "+name}/>}
          </article>;
        })}
      </section>
    </>}
    {section==="settings"&&<>
      {owner&&!space.archived_at&&<section className={panel}><h2 className="text-xl font-semibold">{t("settings")}</h2><Editor key={space.version} {...ctx}/></section>}
      <section className={panel}>
        {!owner?<Action {...ctx} op="leave" target={me.id} confirm={t("leave")+" · "+space.name}/>:<>
          <p>{t("guard")}</p>
          {space.archived_at?<><Action {...ctx} op="restore"/>
            <p>{t("confirm")} <Link className="text-primary underline" href={"/login?next="+encodeURIComponent(base+"/settings")}>{common(locale,"login")}</Link></p>
            <Action {...ctx} op="delete" confirm={t("delete")+" · "+space.name}><label>{space.name}<Input name="name" required autoComplete="off"/></label></Action>
          </>:<Action {...ctx} op="archive" confirm={t("warning")}/>}
        </>}
      </section>
    </>}
  </Shell>;
}
