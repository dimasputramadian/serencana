"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changePassword } from "./password-actions";
import { useI18n } from "@/lib/i18n/context";
export function PasswordForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<{ error?: string; success?: string }, FormData>(changePassword, {});
  return <form action={action} className="mt-8 max-w-md space-y-5"><label className="block">{t("currentPassword")}<Input name="currentPassword" type="password" autoComplete="current-password" required className="mt-2" /></label><label className="block">{t("newPassword")}<Input name="newPassword" type="password" autoComplete="new-password" required minLength={8} className="mt-2" /></label><Button type="submit" disabled={pending}>{pending ? t("saving") : t("changePassword")}</Button><p role="status">{state.error || state.success}</p></form>;
}
