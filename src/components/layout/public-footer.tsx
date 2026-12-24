import { getRequestLocale } from "@/lib/i18n/server";
import { LocaleSwitcher } from "@/components/ui/locale-switcher";
import { Wordmark } from "./wordmark";
import Link from "next/link";

export async function PublicFooter() {
  const locale = await getRequestLocale();
  return (
    <footer className="border-t border-border bg-surface/50">
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8 lg:px-12">
        <Wordmark />
        <Link href="/privacy" className="inline-flex min-h-11 items-center text-sm text-primary underline">
          {locale === "id" ? "Privasi" : "Privacy"}
        </Link>
        <div className="lg:hidden">
          <LocaleSwitcher />
        </div>
        <p className="text-sm text-secondary-foreground">
          {locale === "id"
            ? "Perencanaan bersama, dari mana saja."
            : "Plan together, wherever you are."}
        </p>
      </div>
    </footer>
  );
}
