"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAccount } from "@/features/auth/server";
import { icons,templates,type Operation } from "./model";

export async function mutate(action:Operation, form:FormData) {
  const {supabase,user}=await requireAccount();
  const get=(key:string)=>String(form.get(key)??"");
  if(get("actor")!==user.id) return {error:"denied"} as const;
  const id=get("workspace");
  const target=get("target");
  const role=get("role");
  const invalid={error:"fields"} as const;
  if(action!=="create" && action!=="join" && !z.uuid().safeParse(id).success) return invalid;
  let rpc:string;
  let args:Record<string,unknown>={p_workspace_id:id};
  switch(action){
    case "join":{
      const input=get("token").trim();
      const token=input.match(/^(?:https?:\/\/[^/]+\/join\/)?([a-f0-9]{64})$/)?.[1];
      const code=input.replaceAll("-", "");
      if(!token&&!/^[a-f0-9]{16}$/i.test(code)) return {error:"invalid"} as const;
      rpc=token?"accept_workspace_invite":"accept_workspace_room_code";
      args=token?{p_token:token}:{p_code:code};
      break;
    }
    case "invite":{
      const days=Number(get("days")), uses=Number(get("uses"));
      if(!["member","viewer"].includes(role)||!Number.isInteger(days)||days<1||days>30||!Number.isInteger(uses)||uses<1||uses>100) return invalid;
      rpc="create_workspace_invite_with_code";
      args={...args,p_role:role,p_max_uses:uses,p_expires_at:new Date(Date.now()+days*86400000-1000).toISOString()};
      break;
    }
    case "revoke":case "role":case "transfer":case "remove":case "leave":{
      if(!z.uuid().safeParse(target).success) return invalid;
      const {data:member,error}=await supabase.from("workspace_members").select("user_id").eq("workspace_id",id).eq("status","active").eq("user_id",user.id).maybeSingle();
      if(error||!member) return {error:"denied"} as const;
      if(action==="revoke"){
        const {data}=await supabase.from("workspace_invites").select("id").eq("workspace_id",id).eq("id",target).maybeSingle();
        if(!data) return {error:"denied"} as const;
        rpc="revoke_workspace_invite";
        args={p_invite_id:target};
      }else if(action==="transfer"){
        rpc="transfer_workspace_ownership";
        args.p_successor_member_id=target;
      }else{
        rpc=action==="role"?"change_workspace_member_role":"remove_workspace_member";
        args.p_member_id=target;
        if(action==="role"){
          if(!["admin","member","viewer"].includes(role)) return invalid;
          args.p_role=role;
        }
      }
      break;
    }
    case "create":case "edit":case "archive":case "restore":case "delete":{
      rpc="save_workspace";
      args={p_id:id||null,p_version:Number(get("version")),p_action:action};
      if(action==="delete") args.p_name=get("name");
      if(action==="create"||action==="edit"){
        const name=get("name").trim(), template=get("template"), icon=get("icon");
        if(!name||name.length>100||get("description").length>500||!Object.hasOwn(templates,template)||!Object.hasOwn(icons,icon)) return invalid;
        Object.assign(args,{p_name:name,p_template:template,p_icon:icon,p_description:get("description").trim(),p_modules:form.getAll("modules")});
      }
      break;
    }
    default:return invalid;
  }
  const {data,error}=await supabase.rpc(rpc,args);
  if(error){
    const codes={ "42501":"denied","40001":"stale","23505":"duplicate","P0001":"reauth","23514":"fields",
      "22023":action==="join"?"invalid":"fields" } as const;
    return {error:codes[error.code as keyof typeof codes]??"failed"} as const;
  }
  if(rpc==="accept_workspace_room_code"&&!data?.workspace) {
    return {error:data?.error==="rateLimited"?"rateLimited":"invalid"} as const;
  }
  revalidatePath("/dashboard");
  if(rpc==="accept_workspace_room_code") return {value:String(data.workspace)};
  if(action==="invite") return {value:String(data.token),roomCode:String(data.code)};
  return {value:String(data)};
}
