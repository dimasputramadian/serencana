"use client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveProfile, savePreferences } from "./profile-actions";
import { useI18n } from "@/lib/i18n/context";
type FormState = { error?: string; success?: string };

export function ProfileForm({ name }: { name: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(async (_, form) => saveProfile(form), {});
  return <form action={action} className="space-y-4"><label className="block">{t("displayName")}<Input name="fullName" defaultValue={name} maxLength={120} required className="mt-2" /></label><Button type="submit" disabled={pending}>{pending ? t("saving") : t("saveProfile")}</Button><p role="status">{state.error || state.success}</p></form>;
}

export function PreferencesForm({ locale, theme, timezone }: { locale: string; theme: string; timezone: string }) {
  const { setTheme } = useTheme();
  const router = useRouter();
  const { t } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(async (_, form) => {
    const result = await savePreferences(form);
    if (result.success) { setTheme(String(form.get("theme"))); router.refresh(); }
    return result;
  }, {});
  return <form action={action} className="space-y-4"><label className="block">{t("language")}<select name="locale" defaultValue={locale} className="mt-2 block w-full rounded border border-border bg-surface p-3"><option value="id">Bahasa Indonesia</option><option value="en">English</option></select></label><label className="block">{t("appearance")}<select name="theme" defaultValue={theme} className="mt-2 block w-full rounded border border-border bg-surface p-3"><option value="dark">{t("dark")}</option><option value="light">{t("light")}</option><option value="system">{t("system")}</option></select></label><label className="block">{t("timezone")}<Input name="timezone" defaultValue={timezone} list="timezones" required className="mt-2" /><datalist id="timezones"><option value="Asia/Jakarta" /><option value="Asia/Makassar" /><option value="Asia/Jayapura" /><option value="UTC" /></datalist></label><Button type="submit" disabled={pending}>{pending ? t("saving") : t("savePreferences")}</Button><p role="status">{state.error || state.success}</p></form>;
}
