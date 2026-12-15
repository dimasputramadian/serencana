import Link from "next/link";
import { requireAccount } from "@/features/auth/server";
import { LogoutButton } from "@/features/auth/account-controls";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireAccount();
  const locale = await getRequestLocale();
  return <div className="min-h-screen bg-background text-foreground"><header className="border-b border-border"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4"><Link href="/dashboard" className="font-serif text-xl font-bold">serencana<span className="text-primary">.</span></Link><span className="text-sm text-secondary-foreground">{profile.full_name || user.email}</span></div></header><div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:grid-cols-[12rem_1fr]"><nav aria-label="Akun" className="flex gap-4 border-b border-border pb-4 md:flex-col md:border-b-0 md:border-r md:pr-4"><Link href="/dashboard">{t(locale,"dashboard")}</Link><Link href="/profile">{t(locale,"profile")}</Link><Link href="/settings">{t(locale,"settings")}</Link><LogoutButton accountId={user.id} /></nav><div className="min-w-0">{children}</div></div></div>;
}
