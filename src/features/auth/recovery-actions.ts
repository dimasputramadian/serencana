"use server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { password as passwordSchema } from "./validation";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export async function resetPassword(form: FormData) {
  const locale = await getRequestLocale();
  const token_hash = form.get("token_hash");
  if (typeof token_hash !== "string" || !/^[a-zA-Z0-9_-]{20,512}$/.test(token_hash)) return { error: t(locale, "recoveryInvalid") };
  const parsed = passwordSchema.safeParse(form.get("password"));
  if (!parsed.success) return { error: t(locale, "recoveryPasswordInvalid") };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: t(locale, "authUnavailable") };
  const { error: authError } = await supabase.auth.verifyOtp({ token_hash, type: "recovery" });
  if (authError) return { error: t(locale, "recoveryInvalid") };
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { error: t(locale, "passwordSaveFailed") };
  await supabase.auth.signOut();
  return { success: t(locale, "passwordSaved") };
}
