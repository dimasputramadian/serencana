import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Run only against a disposable development project after both Phase 03A migrations.
const env = Object.fromEntries(readFileSync(".env.local", "utf8").split(/\r?\n/)
  .filter((line) => /^[A-Z_][A-Z0-9_]*=/.test(line))
  .map((line) => { const i = line.indexOf("="); return [line.slice(0, i), line.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !publicKey || !serviceKey || serviceKey.includes("your-supabase")) {
  throw new Error("Disposable Supabase project credentials are required.");
}
const client = (key: string): SupabaseClient => createClient(url!, key,
  { auth: { autoRefreshToken: false, persistSession: false } });
const service = client(serviceKey);
const anon = client(publicKey);
const users: string[] = [];
const workspaces: string[] = [];
const accounts: SupabaseClient[] = [];
function account(index: number): SupabaseClient {
  const value = accounts[index];
  if (!value) throw new Error('Missing synthetic account');
  return value;
}
const password = `Phase03A-${randomUUID()}-A1!`;
const suffix = randomUUID();

describe.sequential("Phase 03A real PostgreSQL workspace security", () => {
  beforeAll(async () => {
    console.info("Synthetic workspace run", suffix);
    for (let i = 0; i < 4; i++) {
      const email = `serencana-phase03a-${suffix}-${i}@example.com`;
      const made = await service.auth.admin.createUser({ email, password, email_confirm: true });
      if (made.error || !made.data.user) throw new Error(`Fixture user failed: ${made.error?.code}`);
      users.push(made.data.user.id);
      const session = client(publicKey);
      const signed = await session.auth.signInWithPassword({ email, password });
      if (signed.error) throw new Error(`Fixture sign-in failed: ${signed.error.code}`);
      accounts.push(session);
    }
  });

  it("creates one owner atomically and blocks anonymous and nonmember reads", async () => {
    const first = await account(0).rpc("create_workspace", { p_name: "Alpha" });
    const second = await account(2).rpc("create_workspace", { p_name: "Beta" });
    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    workspaces.push(first.data, second.data);
    const own = await account(0).from("workspace_members").select("id,role,status").eq("workspace_id", first.data);
    expect(own.data).toHaveLength(1);
    expect(own.data?.[0]).toMatchObject({ role: "owner", status: "active" });
    // Exercise the deferred owner trigger without needing service access to Phase 02's timezone function.
    const ownerless = await service.from("workspace_members").update({ role: "member" })
      .eq("workspace_id", first.data).eq("user_id", users[0]);
    expect(ownerless.error?.code).toBe("23514");
    const anonymous = await anon.from("workspaces").select("id").eq("id", first.data);
    expect(anonymous.error?.code).toBe("42501");
    expect(anonymous.data).toBeNull();
    expect((await account(1).from("workspaces").select("id").eq("id", first.data)).data).toEqual([]);
    expect((await account(0).from("workspaces").select("id").eq("id", second.data)).data).toEqual([]);
    expect((await account(0).from("workspace_members").select("id").eq("workspace_id", second.data)).data).toEqual([]);
    expect((await account(0).rpc("create_workspace_invite", {
      p_workspace_id: second.data, p_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    })).error).not.toBeNull();
  });

  it("accepts a single-use token, hides its hash, and denies replay and escalation", async () => {
    const workspaceId = workspaces[0];
    const invite = await account(0).rpc("create_workspace_invite", {
      p_workspace_id: workspaceId, p_role: "viewer",
      p_expires_at: new Date(Date.now() + 3600_000).toISOString(), p_max_uses: 1,
    });
    expect(invite.error).toBeNull();
    expect(/^[0-9a-f]{64}$/.test(invite.data)).toBe(true);
    expect((await account(0).rpc("create_workspace_invite", {
      p_workspace_id: workspaceId, p_role: "admin", p_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    })).error?.code).toBe("22023");
    expect((await account(0).from("workspace_invites").select("token_hash")).error).not.toBeNull();
    expect((await account(1).rpc("accept_workspace_invite", { p_token: invite.data })).error).toBeNull();
    expect((await account(3).rpc("accept_workspace_invite", { p_token: invite.data })).error).not.toBeNull();
    const viewer = await account(1).from("workspace_members").select("id,role").eq("workspace_id", workspaceId).eq("user_id", users[1]).single();
    expect(viewer.data?.role).toBe("viewer");
    expect((await account(1).from("workspace_members").update({ role: "owner" }).eq("id", viewer.data?.id)).error).not.toBeNull();
    expect((await account(1).rpc("change_workspace_member_role", {
      p_workspace_id: workspaceId, p_member_id: viewer.data?.id, p_role: "admin",
    })).error).not.toBeNull();
    expect((await account(1).from("workspace_modules").update({ is_enabled: true }).eq("workspace_id", workspaceId)).error).not.toBeNull();
  });

  it("rejects expired and revoked invitations", async () => {
    const workspaceId = workspaces[0];
    const expired = await account(0).rpc("create_workspace_invite", {
      p_workspace_id: workspaceId, p_expires_at: new Date(Date.now() - 1000).toISOString(),
    });
    expect(expired.error?.code).toBe("22023");
    const short = await account(0).rpc("create_workspace_invite", {
      p_workspace_id: workspaceId, p_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    });
    expect(short.error).toBeNull();
    // Backdate only this synthetic invitation to exercise redemption after expiry.
    const aged = await service.from("workspace_invites").update({
      created_at: new Date(Date.now() - 7200_000).toISOString(),
      expires_at: new Date(Date.now() - 3600_000).toISOString(),
    }).eq("workspace_id", workspaceId).eq("use_count", 0).select("id").single();
    expect(aged.error).toBeNull();
    expect((await account(3).rpc("accept_workspace_invite", { p_token: short.data })).error?.code).toBe("22023");
    const issued = await account(0).rpc("create_workspace_invite", {
      p_workspace_id: workspaceId, p_expires_at: new Date(Date.now() + 3600_000).toISOString(),
    });
    expect(issued.error).toBeNull();
    const metadata = await account(0).from("workspace_invites").select("id").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(1).single();
    expect((await account(0).rpc("revoke_workspace_invite", { p_invite_id: metadata.data?.id })).error).toBeNull();
    expect((await account(3).rpc("accept_workspace_invite", { p_token: issued.data })).error?.code).toBe("22023");
  });

  it("transfers ownership to an active same-tenant member and revocation removes access", async () => {
    const workspaceId = workspaces[0];
    const member = await account(1).from("workspace_members").select("id").eq("workspace_id", workspaceId).eq("user_id", users[1]).single();
    const foreign = await account(2).from("workspace_members").select("id").eq("workspace_id", workspaces[1]).single();
    const crossTenantInvite = await service.from("workspace_invites").insert({
      workspace_id: workspaceId, created_by: foreign.data?.id, token_hash: "a".repeat(64),
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
    });
    expect(crossTenantInvite.error?.code).toBe("23503");
    expect((await account(0).rpc("transfer_workspace_ownership", {
      p_workspace_id: workspaceId, p_successor_member_id: foreign.data?.id,
    })).error).not.toBeNull();
    expect((await account(0).rpc("transfer_workspace_ownership", {
      p_workspace_id: workspaceId, p_successor_member_id: member.data?.id,
    })).error).toBeNull();
    expect((await account(0).rpc("change_workspace_member_role", {
      p_workspace_id: workspaceId, p_member_id: member.data?.id, p_role: "member",
    })).error).not.toBeNull();
    const workspace = await account(1).from("workspaces").select("owner_id").eq("id", workspaceId).single();
    expect(workspace.data?.owner_id).toBe(users[1]);
    const oldOwner = await account(1).from("workspace_members").select("id,role").eq("workspace_id", workspaceId).eq("user_id", users[0]).single();
    expect(oldOwner.data?.role).toBe("admin");
    const owners = await account(1).from("workspace_members").select("user_id").eq("workspace_id", workspaceId).eq("role", "owner").eq("status", "active");
    expect(owners.data).toEqual([{ user_id: users[1] }]);
    const options = { p_workspace_id: workspaceId, p_expires_at: new Date(Date.now() + 3600_000).toISOString() };
    const link = await account(0).rpc("create_workspace_invite", options);
    expect(link.error).toBeNull();
    expect((await account(3).rpc("accept_workspace_invite", { p_token: link.data })).error).toBeNull();
    expect((await account(3).rpc("create_workspace_invite", options)).error?.code).toBe("42501");
    expect((await account(3).from("workspace_invites").select("id").eq("workspace_id", workspaceId)).data).toEqual([]);
    const target = { p_workspace_id: workspaceId, p_member_id: oldOwner.data?.id };
    expect((await account(1).rpc("remove_workspace_member", target)).error?.code).toBe("42501");
    expect((await account(1).rpc("change_workspace_member_role", { ...target, p_role: "member" })).error).toBeNull();
    expect((await account(1).rpc("remove_workspace_member", {
      p_workspace_id: workspaceId, p_member_id: oldOwner.data?.id,
    })).error).toBeNull();
    expect((await account(0).from("workspaces").select("id").eq("id", workspaceId)).data).toEqual([]);
  });

  it("retains membership history and requires a fresh invitation after leaving", async () => {
    const id = workspaces[0];
    const owner = account(1), peer = account(3);
    const roster = await owner.rpc("workspace_roster", { p_workspace_id: id });
    expect(roster.error).toBeNull();
    expect(roster.data).toHaveLength(2);
    const member = roster.data.find((m: {user_id:string}) => m.user_id === users[3]);
    expect(Object.keys(member).sort()).toEqual(["full_name","id","role","user_id"]);
    const issue = () => owner.rpc("create_workspace_invite", {
      p_workspace_id:id, p_expires_at:new Date(Date.now()+3600000).toISOString(), p_max_uses:2,
    });
    const old = await issue();
    expect(old.error).toBeNull();
    expect((await peer.rpc("accept_workspace_invite",{p_token:old.data})).error?.code).toBe("23505");
    expect((await peer.rpc("remove_workspace_member",{p_workspace_id:id,p_member_id:member.id})).error).toBeNull();
    expect((await peer.rpc("workspace_roster",{p_workspace_id:id})).data).toEqual([]);
    expect((await peer.rpc("accept_workspace_invite",{p_token:old.data})).error?.code).toBe("22023");
    const fresh = await issue();
    expect(fresh.error).toBeNull();
    expect((await peer.rpc("accept_workspace_invite",{p_token:fresh.data})).error).toBeNull();
    const joined = await peer.from("workspace_members").select("id,status").eq("workspace_id",id).eq("user_id",users[3]);
    expect(joined.data).toEqual([{id:member.id,status:"active"}]);
  });

  it("checks versions, ownership, module plans, archive, restore, confirmation and soft deletion", async () => {
    const owner=account(1), id=workspaces[0];
    const save=(action:string,version:number,name="Alpha edited",actor=owner)=>actor.rpc("save_workspace",{
      p_id:id,p_version:version,p_action:action,p_name:name,p_icon:"home",p_template:"custom",
      p_modules:["finance","budget"],p_description:"Phase 03D",
    });
    expect((await save("edit",2,"Forbidden",account(3))).error?.code).toBe("42501");
    expect((await save("edit",2)).error).toBeNull();
    expect((await save("edit",2)).error?.code).toBe("40001");
    const edited=await owner.from("workspaces").select("name,planned_modules,version").eq("id",id).single();
    expect(edited.data).toEqual({name:"Alpha edited",planned_modules:["finance","budget"],version:3});
    expect((await owner.from("workspace_modules").select("module_key").eq("workspace_id",id).eq("is_enabled",true)).data).toEqual([]);
    expect((await save("archive",3)).error).toBeNull();
    expect((await save("edit",4)).error?.code).toBe("22023");
    expect((await owner.from("workspace_invites").select("id").eq("workspace_id",id).is("revoked_at",null)).data).toEqual([]);
    expect((await save("restore",4)).error).toBeNull();
    expect((await save("delete",5)).error?.code).toBe("22023");
    expect((await save("archive",5)).error).toBeNull();
    expect((await save("delete",6,"wrong")).error?.code).toBe("22023");
    expect((await save("delete",6)).error).toBeNull();
    for(const table of ["workspaces","workspace_members","workspace_modules","workspace_invites"]){
      const result=await owner.from(table).select(table==="workspaces"?"id":"workspace_id").eq(table==="workspaces"?"id":"workspace_id",id);
      expect(result.error).toBeNull();
      expect(result.data).toEqual([]);
    }
    expect((await owner.rpc("workspace_roster",{p_workspace_id:id})).data).toEqual([]);
  });
});
