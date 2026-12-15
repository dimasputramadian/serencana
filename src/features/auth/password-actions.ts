"use server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { password as passwordSchema } from "./validation";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export async function changePassword(_: { error?: string; success?: string }, form: FormData) {
  const locale = await getRequestLocale();
  const current = form.get("currentPassword");
  const next = passwordSchema.safeParse(form.get("newPassword"));
  if (typeof current !== "string" || !next.success || current === next.data) return { error: t(locale, "passwordInvalid") };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: t(locale, "authUnavailable") };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: t(locale, "invalidLink") };
  const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (verifyError) return { error: t(locale, "passwordCurrentWrong") };
  const { error } = await supabase.auth.updateUser({ password: next.data });
  if (error) return { error: t(locale, "passwordSaveFailed") };
  return { success: t(locale, "passwordSaved") };
}
