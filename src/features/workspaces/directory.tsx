import Link from "next/link";
import {requireAccount} from "@/features/auth/server";
import {getRequestLocale} from "@/lib/i18n/server";
import {Input} from "@/components/ui/input";
import {Action,Connection,Editor,Failure,panel} from "./forms";
import {words,icons,type Role,type Space} from "./model";

export async function Directory(){
  const {supabase,user}=await requireAccount();
  const t=words(await getRequestLocale());
  const {data,error}=await supabase.from("workspace_members")
    .select("role,workspaces!workspace_members_workspace_id_fkey(id,name,icon,archived_at,workspace_members!workspace_members_workspace_id_fkey(status))")
    .eq("user_id",user.id).eq("status","active").order("joined_at",{ascending:false});
  const rows=(data??[]) as unknown as {role:Role;workspaces:Space & {workspace_members:{status:string}[]}}[];
  return <section className="mt-8 grid min-w-0 gap-5">
    <Connection/>
    <h2 className="font-serif text-3xl">{t("list")}</h2>
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <details className={panel}><summary className="cursor-pointer font-semibold text-primary">＋ {t("create")}</summary><Editor actor={user.id}/></details>
      <details className={panel}><summary className="cursor-pointer font-semibold text-primary">↗ {t("join")}</summary>
        <Action op="join" actor={user.id}><label>{t("joinInput")}<Input name="token" maxLength={512} autoComplete="off" spellCheck={false} required/></label></Action>
      </details>
    </div>
    {error?<Failure/>:!rows.length?<p className="text-secondary-foreground">{t("empty")}</p>:
      [false,true].map(archived=>{
        const group=rows.filter(row=>row.workspaces&&Boolean(row.workspaces.archived_at)===archived);
        return group.length>0&&<section key={String(archived)}>
          <h3 className="mb-2 text-sm text-secondary-foreground">{t(archived?"archived":"active")} · {group.length}</h3>
          {group.map(({workspaces:w,role})=><Link key={w.id} href={"/w/"+w.id} className="flex items-center gap-4 border-t border-border py-4 hover:bg-surface-raised">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-raised text-2xl text-primary">{icons[w.icon]}</span>
            <div className="min-w-0 flex-1"><strong className="[overflow-wrap:anywhere]">{w.name}</strong>
              <p className="text-sm text-secondary-foreground">{t(role)} · {t("members")} ({w.workspace_members.filter(m=>m.status==="active").length})</p></div>
            <span aria-hidden>→</span></Link>)}
        </section>;
      })}
  </section>;
}
