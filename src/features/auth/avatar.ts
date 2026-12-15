"use server";
import { revalidatePath } from "next/cache";
import { requireAccount } from "./server";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
import { avatarMime, detectAvatarExtension, MAX_AVATAR_BYTES } from "./avatar-validation";

export async function uploadAvatar(_: { error?: string; success?: string }, form: FormData) {
  const locale = await getRequestLocale();
  const file = form.get("avatar");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_AVATAR_BYTES) return { error: t(locale, "avatarInvalid") };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = detectAvatarExtension(bytes, file.type);
  if (!ext) return { error: t(locale, "avatarTypeInvalid") };
  const { supabase, user, profile } = await requireAccount("/profile");
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(path, bytes, { contentType: avatarMime(ext), upsert: false });
  if (uploadError) return { error: t(locale, "avatarUploadFailed") };
  const { error: profileError } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
  if (profileError) { await supabase.storage.from("avatars").remove([path]); return { error: t(locale, "avatarSaveFailed") }; }
  if (profile.avatar_path) await supabase.storage.from("avatars").remove([profile.avatar_path]);
  revalidatePath("/profile");
  return { success: t(locale, "avatarSaved") };
}

export async function removeAvatar() {
  const locale = await getRequestLocale();
  const { supabase, user, profile } = await requireAccount("/profile");
  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", user.id);
  if (error) return { error: t(locale, "avatarRemoveFailed") };
  if (profile.avatar_path) await supabase.storage.from("avatars").remove([profile.avatar_path]);
  revalidatePath("/profile");
  return { success: t(locale, "avatarRemoved") };
}
