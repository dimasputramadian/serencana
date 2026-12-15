"use server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeLocale } from "./messages";

export async function setLocale(value: string) {
  if (value !== "id" && value !== "en") return { error: true };
  const locale = normalizeLocale(value);
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase.from("user_preferences").update({ locale }).eq("user_id", user.id);
      if (error) return { error: true };
    }
  }
  (await cookies()).set("serencana_locale", locale, { sameSite: "lax", path: "/", maxAge: 31536000 });
  return { success: true };
}
