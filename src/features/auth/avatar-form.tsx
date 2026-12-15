"use client";
import { useActionState } from "react";
import { uploadAvatar, removeAvatar } from "./avatar";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
export function AvatarForm({ hasAvatar }: { hasAvatar: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<{ error?: string; success?: string }, FormData>(uploadAvatar, {});
  const [removeState, removeAction, removing] = useActionState<{ error?: string; success?: string }, FormData>(async () => removeAvatar(), {});
  return <div className="mt-6 space-y-3"><form action={action} className="flex flex-wrap items-end gap-3"><label className="text-sm">{t("photo")}<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 block" /></label><Button type="submit" disabled={pending}>{pending ? t("saving") : t("uploadPhoto")}</Button></form>{hasAvatar && <form action={removeAction}><Button variant="secondary" type="submit" disabled={removing}>{t("removePhoto")}</Button></form>}<p role="status" className="text-sm">{state.error || state.success || removeState.error || removeState.success}</p></div>;
}
