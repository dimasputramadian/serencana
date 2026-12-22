import Link from "next/link";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";
import { Wordmark } from "./wordmark";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export async function PublicHeader() {
  const locale = await getRequestLocale(),
    id = locale === "id";
  return (
    <header className="border-b border-border bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        {t(locale, "skip")}
      </a>
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-8 lg:px-12">
        <Wordmark />
        <nav
          aria-label={t(locale, "nav")}
          className="flex min-h-11 flex-wrap items-center gap-3 sm:gap-5"
        >
          <a
            href="#kapabilitas"
            className="hidden text-sm text-secondary-foreground hover:text-primary md:inline"
          >
            {id ? "Fitur" : "Features"}
          </a>
          <div className="hidden lg:block">
            <LocaleSwitcher />
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-primary"
          >
            {t(locale, "login")}
          </Link>
          <ThemeSwitcher />
        </nav>
      </div>
    </header>
  );
}
