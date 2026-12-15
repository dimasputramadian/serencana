import {
  FolderKanban,
  KanbanSquare,
  PackageCheck,
  ReceiptText,
  WifiOff,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ServiceWorkerRegistrar } from "@/components/providers/sw-registrar";
import { getRequestLocale } from "@/lib/i18n/server";
import { t } from "@/lib/i18n/messages";

const PLANNED_CAPABILITIES = [
  {
    titleKey: "plannedWorkspaceTitle",
    phase: "Phase 03",
    descriptionKey: "plannedWorkspace",
    icon: FolderKanban,
  },
  {
    titleKey: "plannedKanbanTitle",
    phase: "Phase 04–05",
    descriptionKey: "plannedKanban",
    icon: KanbanSquare,
  },
  {
    titleKey: "plannedLogisticsTitle",
    phase: "Phase 07",
    descriptionKey: "plannedLogistics",
    icon: PackageCheck,
  },
  {
    titleKey: "plannedFinanceTitle",
    phase: "Phase 08–09",
    descriptionKey: "plannedFinance",
    icon: ReceiptText,
  },
  {
    titleKey: "plannedOfflineTitle",
    phase: "Phase 06–10",
    descriptionKey: "plannedOffline",
    icon: WifiOff,
  },
] as const;

export default async function LandingPage() {
  const locale = await getRequestLocale();
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ServiceWorkerRegistrar />
      <PublicHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <section aria-labelledby="hero-title" className="max-w-3xl">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Badge variant="gold">Plan. Work. Split. Together.</Badge>
            <Badge variant="info">{t(locale, "phase02")}</Badge>
          </div>

          <h1
            id="hero-title"
            className="font-serif text-[42px] font-semibold leading-[1.08] tracking-tight text-foreground sm:text-6xl"
          >
            {locale === "id" ? "Banyak kepala." : "Many minds."}{" "}
            <span className="italic text-primary">{locale === "id" ? "Satu rencana." : "One plan."}</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary-foreground sm:text-lg">
            {t(locale, "publicIntro")}
          </p>
        </section>

        <section
          id="status-fase"
          aria-label={t(locale, "statusLabel")}
          className="mt-10"
        >
          <Alert variant="info">
            <AlertTitle>{t(locale, "publicStatus")}</AlertTitle>
            <AlertDescription>
              {t(locale, "publicStatusDesc")}
            </AlertDescription>
          </Alert>
        </section>

        <section
          id="kapabilitas"
          aria-labelledby="capabilities-heading"
          className="mt-14"
        >
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="capabilities-heading"
                className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                {t(locale, "plannedCapabilities")}
              </h2>
              <p className="mt-1 text-sm text-secondary-foreground">
                {t(locale, "plannedCapabilitiesDesc")}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PLANNED_CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.titleKey} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-surface-raised text-primary">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <Badge variant="default">{item.phase.replace("Phase", t(locale,"phaseLabel"))} · {t(locale, "scheduled")}</Badge>
                    </div>
                    <CardTitle>{t(locale,item.titleKey)}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{t(locale, item.descriptionKey)}</CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
