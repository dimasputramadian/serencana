import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "./validation";

export async function requireAccount(next = "/dashboard") {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?error=config");
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect(`/login?next=${encodeURIComponent(safeNext(next))}`);
  const { data: profile, error: profileError } = await supabase.from("profiles").select("id,email,full_name,avatar_path,app_role,status,onboarding_completed_at,created_at").eq("id", user.id).single();
  if (profileError || !profile || profile.status !== "active") redirect("/login?error=account");
  const { data: preferences } = await supabase.from("user_preferences").select("locale,theme,timezone,onboarding_step").eq("user_id", user.id).single();
  return { supabase, user, profile, preferences };
}
