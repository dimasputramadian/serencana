"use client";
import { useHydrated } from "@/lib/use-hydrated";
import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { setLocale } from "@/lib/i18n/actions";
export function LocaleSwitcher() {
  const hydrated = useHydrated();
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  return <label className="text-xs text-secondary-foreground">{t("language")}<select aria-label={t("language")} value={locale} disabled={!hydrated || pending} onChange={event => { const next = event.target.value; startTransition(async () => { const result = await setLocale(next); if (result.error) setError(true); else location.reload(); }); }} className="ml-2 rounded border border-border bg-surface px-2 py-1 text-foreground"><option value="id">Indonesia</option><option value="en">English</option></select>{error && <span role="alert" className="ml-2">{t("preferencesSaveFailed")}</span>}</label>;
}
