import { requireAccount } from "@/features/auth/server";
import { ProfileForm } from "@/features/auth/action-form";
import { AvatarForm } from "@/features/auth/avatar-form";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
export default async function Page() {
  const { supabase, user, profile, preferences } = await requireAccount("/profile");
  const locale = await getRequestLocale();
  const signed = profile.avatar_path ? await supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, 60) : null;
  return <main className="max-w-xl"><h1 className="font-serif text-4xl">{t(locale,"profile")}</h1>{signed?.data?.signedUrl ? <div className="mt-8 h-16 w-16 overflow-hidden rounded-full">
    {/* Signed private URLs are short-lived and intentionally bypass shared image optimization. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={signed.data.signedUrl} alt={t(locale,"photo")} className="h-16 w-16 object-cover" />
  </div> : <div className="mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-primary text-xl text-primary-foreground">{(profile.full_name || user.email || "?").slice(0, 1).toUpperCase()}</div>}<p className="mt-5 text-sm text-secondary-foreground">{t(locale,"email")}: {user.email}</p><p className="mt-1 text-sm text-secondary-foreground">{t(locale,"created")}: {new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", { timeZone: preferences?.timezone || "Asia/Jakarta", dateStyle: "long" }).format(new Date(profile.created_at))}</p><div className="mt-8"><ProfileForm name={profile.full_name} /><AvatarForm hasAvatar={!!profile.avatar_path} /></div></main>;
}
