import Link from "next/link";
import { Wordmark } from "@/components/layout/wordmark";
import { CommandSearch } from "@/components/navigation/command-search";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { requireAccount } from "@/features/auth/server";
import { LogoutButton } from "@/features/auth/account-controls";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export default async function PersonalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await requireAccount();
  const locale = await getRequestLocale();
  return (
    <div className="min-h-screen bg-background text-foreground [overflow-wrap:anywhere]">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Wordmark href="/dashboard" />
          <div className="flex flex-wrap items-center gap-3">
            <CommandSearch
              id={locale === "id"}
              destinations={[
                ...(["dashboard", "profile", "settings"] as const).map(
                  (key) => ({ href: "/" + key, label: t(locale, key) }),
                ),
                {
                  href: "/inbox",
                  label: locale === "id" ? "Notifikasi" : "Inbox",
                },
                {
                  href: "/my-tasks",
                  label: locale === "id" ? "Tugas saya" : "My tasks",
                },
                ...(profile.app_role === "user"
                  ? []
                  : [
                      {
                        href: "/admin",
                        label:
                          locale === "id" ? "Administrasi" : "Administration",
                      },
                    ]),
              ]}
            />
            <ThemeSwitcher />
          </div>
          <span className="truncate text-sm text-secondary-foreground">
            {profile.full_name || user.email}
          </span>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-7 px-5 py-7 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          aria-label={t(locale, "nav")}
          className="order-last flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 pb-[env(safe-area-inset-bottom)] text-sm md:order-first md:flex-col md:items-start md:justify-start md:border-t-0 md:border-r md:pr-4"
        >
          {(["dashboard", "profile", "settings"] as const).map((key) => (
            <Link
              className="inline-flex min-h-11 items-center hover:text-primary"
              key={key}
              href={"/" + key}
            >
              {t(locale, key)}
            </Link>
          ))}
          <Link
            className="inline-flex min-h-11 items-center hover:text-primary"
            href="/my-tasks"
          >
            {locale === "id" ? "Tugas saya" : "My tasks"}
          </Link>
          <Link
            className="inline-flex min-h-11 items-center hover:text-primary"
            href="/inbox"
          >
            {locale === "id" ? "Notifikasi" : "Inbox"}
          </Link>
          <LogoutButton accountId={user.id} />
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
