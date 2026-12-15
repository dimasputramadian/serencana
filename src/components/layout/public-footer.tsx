import { Separator } from "@/components/ui/separator";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";

export async function PublicFooter() {
  const locale = await getRequestLocale();
  return (
    <footer className="mt-16 border-t border-border bg-surface/50">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-base font-semibold text-foreground">
              serencana<span className="text-brand-gold">.</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Plan. Work. Split. Together. · {t(locale, "foundation")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-secondary-foreground">
            <div className="lg:hidden"><LocaleSwitcher /></div>
            <span>{t(locale, "language")}: {t(locale, "defaultLanguage")}</span>
            <Separator orientation="vertical" className="h-3.5" />
            <span>{t(locale, "currency")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
