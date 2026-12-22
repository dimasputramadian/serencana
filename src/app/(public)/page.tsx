import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  FolderKanban,
  PackageCheck,
  ReceiptText,
  WifiOff,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { ServiceWorkerRegistrar } from "@/components/providers/sw-registrar";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

const capabilities = [
  ["plannedWorkspaceTitle", "plannedWorkspace", FolderKanban],
  ["plannedKanbanTitle", "plannedKanban", CalendarDays],
  ["plannedLogisticsTitle", "plannedLogistics", PackageCheck],
  ["plannedFinanceTitle", "plannedFinance", ReceiptText],
  ["plannedOfflineTitle", "plannedOffline", WifiOff],
] as const;

export default async function LandingPage() {
  const locale = await getRequestLocale(),
    id = locale === "id";
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ServiceWorkerRegistrar />
      <PublicHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[90rem] flex-1 px-5 sm:px-8 lg:px-12"
      >
        <section
          id="status-fase"
          className="grid items-center gap-10 border-b border-border py-14 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12"
        >
          <div className="editorial-enter min-w-0">
            <h1 className="font-serif text-[clamp(2.65rem,6.2vw,5.75rem)] font-semibold leading-[1.03] tracking-tight">
              {id ? "Banyak kepala." : "Many minds."}
              <br />
              <span className="italic text-primary">
                {id ? "Satu rencana." : "One plan."}
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-secondary-foreground md:text-lg">
              {t(locale, "publicIntro")}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/register"
                className="editorial-action inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-5 font-semibold text-primary-foreground"
              >
                {id ? "Buat akun" : "Create an account"}
                <ArrowUpRight size={18} aria-hidden />
              </Link>
              <a
                href="#kapabilitas"
                className="inline-flex min-h-12 items-center underline decoration-border underline-offset-4 hover:text-primary"
              >
                {id ? "Jelajahi fitur" : "Explore features"}
              </a>
            </div>
          </div>
          <aside
            className="editorial-preview editorial-enter min-w-0 rounded-2xl border border-border bg-surface p-5 sm:p-7"
            aria-label={id ? "Contoh ruang kerja" : "Example workspace"}
          >
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-secondary-foreground">
                  {id ? "Contoh ruang kerja" : "Example workspace"}
                </p>
                <p className="mt-2 font-serif text-3xl">
                  {id ? "Akhir pekan di gunung" : "A weekend in the hills"}
                </p>
              </div>
              <PackageCheck
                className="shrink-0 text-primary"
                size={24}
                aria-hidden
              />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
                <p className="text-xs text-secondary-foreground">
                  {id ? "Persiapan" : "Preparation"}
                </p>
                <p className="mt-1 font-mono text-lg text-primary sm:text-2xl">
                  6 / 8
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
                <p className="text-xs text-secondary-foreground">
                  {id ? "Pengeluaran" : "Expenses"}
                </p>
                <p className="mt-1 font-mono text-sm text-primary sm:text-xl">
                  Rp 480.000
                </p>
              </div>
            </div>
            <ul className="mt-5 divide-y divide-border text-sm">
              {(id
                ? [
                    ["Tenda dan perlengkapan", "Siap"],
                    ["Tiket dan transportasi", "Dikerjakan"],
                    ["Pembagian biaya", "Ditinjau"],
                  ]
                : [
                    ["Tent and supplies", "Ready"],
                    ["Tickets and transport", "In progress"],
                    ["Expense shares", "In review"],
                  ]
              ).map(([title, stage]) => (
                <li
                  className="flex flex-wrap justify-between gap-x-5 gap-y-1 py-3"
                  key={title}
                >
                  <span>{title}</span>
                  <span className="text-secondary-foreground">{stage}</span>
                </li>
              ))}
            </ul>
          </aside>
        </section>
        <section
          id="kapabilitas"
          aria-labelledby="capabilities-heading"
          className="py-12 md:py-16"
        >
          <h2
            id="capabilities-heading"
            className="max-w-2xl font-serif text-3xl font-semibold tracking-tight md:text-5xl"
          >
            {id ? "Dari rencana hingga tuntas" : "From the plan to the finish"}
          </h2>
          <div className="mt-7 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map(([title, description, Icon]) => (
              <article
                className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 border-t border-border py-5"
                key={title}
              >
                <span className="grid size-10 place-items-center rounded-lg bg-surface-raised text-primary">
                  <Icon size={19} aria-hidden />
                </span>
                <div>
                  <h3 className="font-serif text-xl">{t(locale, title)}</h3>
                  <p className="mt-2 text-sm leading-6 text-secondary-foreground">
                    {t(locale, description)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
