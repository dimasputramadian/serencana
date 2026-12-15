"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireAccount } from "./server";
import { profileSchema, preferencesSchema } from "./validation";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export async function saveProfile(form: FormData) {
  const locale = await getRequestLocale();
  const { supabase, user } = await requireAccount("/profile");
  const parsed = profileSchema.safeParse({ fullName: form.get("fullName") });
  if (!parsed.success) return { error: t(locale, "profileInvalid") };
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", user.id);
  if (error) return { error: t(locale, "profileSaveFailed") };
  revalidatePath("/profile"); revalidatePath("/dashboard");
  return { success: t(locale, "profileSaved") };
}

export async function savePreferences(form: FormData) {
  const locale = await getRequestLocale();
  const { supabase, user } = await requireAccount("/settings");
  const parsed = preferencesSchema.safeParse({ locale: form.get("locale"), theme: form.get("theme"), timezone: form.get("timezone") });
  if (!parsed.success) return { error: t(locale, "preferencesInvalid") };
  const { error } = await supabase.from("user_preferences").update(parsed.data).eq("user_id", user.id);
  if (error) return { error: t(locale, "preferencesSaveFailed") };
  const store = await cookies();
  store.set("serencana_locale", parsed.data.locale, { sameSite: "lax", path: "/", maxAge: 31536000 });
  store.set("serencana_theme", parsed.data.theme, { sameSite: "lax", path: "/", maxAge: 31536000 });
  revalidatePath("/settings"); revalidatePath("/dashboard");
  return { success: t(parsed.data.locale, "preferencesSaved") };
}
